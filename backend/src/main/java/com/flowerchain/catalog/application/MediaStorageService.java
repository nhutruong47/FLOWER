package com.flowerchain.catalog.application;

import com.flowerchain.shared.api.FlowerChainException;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Product & Proof-of-Delivery image upload service.
 * Uses Cloudflare R2 / AWS S3 (SigV4 PUT) when configured, with local disk fallback for dev.
 */
@Service
public class MediaStorageService {

    private static final long MAX_BYTES = 5L * 1024 * 1024; // 5 MB
    private static final Map<String, String> ALLOWED_CONTENT_TYPES = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp");

    private static final DateTimeFormatter AMZ_DATE =
            DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC);
    private static final DateTimeFormatter DATE_STAMP =
            DateTimeFormatter.ofPattern("yyyyMMdd").withZone(ZoneOffset.UTC);

    public record UploadedMediaDto(String fileName, String url, String contentType, long sizeBytes, String storage) {}

    private final String endpoint;
    private final String bucket;
    private final String region;
    private final String accessKey;
    private final String secretKey;
    private final String publicUrl;
    private final Path localDir;
    private final Clock clock;
    private final HttpClient httpClient;

    public MediaStorageService(
            @Value("${flowerchain.storage.endpoint:}") String endpoint,
            @Value("${flowerchain.storage.bucket:}") String bucket,
            @Value("${flowerchain.storage.region:auto}") String region,
            @Value("${flowerchain.storage.access-key:}") String accessKey,
            @Value("${flowerchain.storage.secret-key:}") String secretKey,
            @Value("${flowerchain.storage.public-url:}") String publicUrl,
            @Value("${flowerchain.storage.local-dir:uploads}") String localDir,
            Clock clock) {
        this.endpoint = trimOrEmpty(endpoint).replaceAll("/+$", "");
        this.bucket = trimOrEmpty(bucket);
        this.region = trimOrEmpty(region).isBlank() ? "auto" : trimOrEmpty(region);
        this.accessKey = trimOrEmpty(accessKey);
        this.secretKey = trimOrEmpty(secretKey);
        this.publicUrl = trimOrEmpty(publicUrl).replaceAll("/+$", "");
        this.localDir = Path.of(trimOrEmpty(localDir).isBlank() ? "uploads" : trimOrEmpty(localDir)).toAbsolutePath().normalize();
        this.clock = clock;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6)).build();
    }

    public boolean isCloudStorageConfigured() {
        return !endpoint.isBlank() && !bucket.isBlank() && !accessKey.isBlank() && !secretKey.isBlank();
    }

    public UploadedMediaDto uploadImage(String contentType, byte[] bytes) {
        String normalizedType = contentType == null ? "" : contentType.trim().toLowerCase();
        String ext = ALLOWED_CONTENT_TYPES.get(normalizedType);
        if (ext == null) {
            throw FlowerChainException.badRequest(
                    "UNSUPPORTED_IMAGE_TYPE", "Only image/jpeg, image/png, and image/webp are supported.");
        }
        if (bytes == null || bytes.length == 0 || bytes.length > MAX_BYTES) {
            throw FlowerChainException.badRequest(
                    "INVALID_IMAGE_SIZE", "Image must be non-empty and at most 5 MB.");
        }

        String fileName = "fc-" + UUID.randomUUID() + ext;
        if (isCloudStorageConfigured()) {
            uploadToS3Compatible(fileName, normalizedType, bytes);
            String url = publicUrl.isBlank()
                    ? endpoint + "/" + bucket + "/" + fileName
                    : publicUrl + "/" + fileName;
            return new UploadedMediaDto(fileName, url, normalizedType, bytes.length, "s3-r2");
        }

        try {
            Files.createDirectories(localDir);
            Path target = localDir.resolve(fileName).normalize();
            if (!target.startsWith(localDir)) {
                throw FlowerChainException.badRequest("INVALID_FILE_PATH", "Invalid target path.");
            }
            Files.write(target, bytes);
            return new UploadedMediaDto(fileName, "/api/v1/media/" + fileName, normalizedType, bytes.length, "local-dev");
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to save uploaded image locally", ex);
        }
    }

    public byte[] readLocalImage(String fileName) {
        if (fileName == null || !fileName.matches("[a-zA-Z0-9._-]{4,120}")) {
            throw FlowerChainException.notFound("Media file not found.");
        }
        Path target = localDir.resolve(fileName).normalize();
        if (!target.startsWith(localDir) || !Files.isRegularFile(target)) {
            throw FlowerChainException.notFound("Media file not found.");
        }
        try {
            return Files.readAllBytes(target);
        } catch (IOException ex) {
            throw FlowerChainException.notFound("Media file could not be read.");
        }
    }

    private void uploadToS3Compatible(String objectKey, String contentType, byte[] payload) {
        try {
            Instant now = Instant.now(clock);
            String amzDate = AMZ_DATE.format(now);
            String dateStamp = DATE_STAMP.format(now);
            URI uri = URI.create(endpoint + "/" + bucket + "/" + objectKey);
            String host = uri.getHost() + (uri.getPort() > 0 ? ":" + uri.getPort() : "");
            String payloadHash = sha256Hex(payload);

            String canonicalHeaders = "content-type:" + contentType + "\n"
                    + "host:" + host + "\n"
                    + "x-amz-content-sha256:" + payloadHash + "\n"
                    + "x-amz-date:" + amzDate + "\n";
            String signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
            String canonicalRequest = "PUT\n" + uri.getRawPath() + "\n\n"
                    + canonicalHeaders + "\n" + signedHeaders + "\n" + payloadHash;

            String credentialScope = dateStamp + "/" + region + "/s3/aws4_request";
            String stringToSign = "AWS4-HMAC-SHA256\n" + amzDate + "\n" + credentialScope + "\n"
                    + sha256Hex(canonicalRequest.getBytes(StandardCharsets.UTF_8));

            byte[] signingKey = getSignatureKey(secretKey, dateStamp, region, "s3");
            String signature = HexFormat.of().formatHex(hmacSha256(signingKey, stringToSign));
            String authorization = "AWS4-HMAC-SHA256 Credential=" + accessKey + "/" + credentialScope
                    + ", SignedHeaders=" + signedHeaders + ", Signature=" + signature;

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(uri)
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", contentType)
                    .header("x-amz-content-sha256", payloadHash)
                    .header("x-amz-date", amzDate)
                    .header("Authorization", authorization)
                    .PUT(HttpRequest.BodyPublishers.ofByteArray(payload))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("Object storage upload failed with status " + response.statusCode());
            }
        } catch (Exception ex) {
            throw new IllegalStateException("Cloud object storage upload failed: " + ex.getMessage(), ex);
        }
    }

    private static String sha256Hex(byte[] data) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        return HexFormat.of().formatHex(md.digest(data));
    }

    private static byte[] hmacSha256(byte[] key, String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
    }

    private static byte[] getSignatureKey(String key, String dateStamp, String regionName, String serviceName) throws Exception {
        byte[] kSecret = ("AWS4" + key).getBytes(StandardCharsets.UTF_8);
        byte[] kDate = hmacSha256(kSecret, dateStamp);
        byte[] kRegion = hmacSha256(kDate, regionName);
        byte[] kService = hmacSha256(kRegion, serviceName);
        return hmacSha256(kService, "aws4_request");
    }

    private static String trimOrEmpty(String v) {
        return v == null ? "" : v.trim();
    }
}
