package com.flowerchain.branch.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.shared.api.FlowerChainException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class GeocodingService {

    private static final Logger log = LoggerFactory.getLogger(GeocodingService.class);

    public record GeocodeResult(
            String formattedAddress,
            String district,
            String city,
            double latitude,
            double longitude,
            String provider) {}

    private record LocalDistrictPreset(String matchKey, String district, String city, double lat, double lng) {}

    private static final List<LocalDistrictPreset> VIETNAM_PRESETS = List.of(
            new LocalDistrictPreset("quan 1", "Quận 1", "TP. Hồ Chí Minh", 10.7744, 106.7037),
            new LocalDistrictPreset("district 1", "Quận 1", "TP. Hồ Chí Minh", 10.7744, 106.7037),
            new LocalDistrictPreset("quan 3", "Quận 3", "TP. Hồ Chí Minh", 10.7769, 106.6900),
            new LocalDistrictPreset("district 3", "Quận 3", "TP. Hồ Chí Minh", 10.7769, 106.6900),
            new LocalDistrictPreset("binh thanh", "Quận Bình Thạnh", "TP. Hồ Chí Minh", 10.8038, 106.7091),
            new LocalDistrictPreset("phu nhuan", "Quận Phú Nhuận", "TP. Hồ Chí Minh", 10.7992, 106.6803),
            new LocalDistrictPreset("tan binh", "Quận Tân Bình", "TP. Hồ Chí Minh", 10.8014, 106.6526),
            new LocalDistrictPreset("quan 7", "Quận 7", "TP. Hồ Chí Minh", 10.7340, 106.7218),
            new LocalDistrictPreset("thu duc", "TP. Thủ Đức", "TP. Hồ Chí Minh", 10.8505, 106.7719),
            new LocalDistrictPreset("thao dien", "TP. Thủ Đức", "TP. Hồ Chí Minh", 10.8035, 106.7335),
            new LocalDistrictPreset("hoan kiem", "Quận Hoàn Kiếm", "Hà Nội", 21.0245, 105.8561),
            new LocalDistrictPreset("ba dinh", "Quận Ba Đình", "Hà Nội", 21.0355, 105.8266),
            new LocalDistrictPreset("cau giay", "Quận Cầu Giấy", "Hà Nội", 21.0362, 105.7906),
            new LocalDistrictPreset("dong da", "Quận Đống Đa", "Hà Nội", 21.0181, 105.8292),
            new LocalDistrictPreset("hai chau", "Quận Hải Châu", "Đà Nẵng", 16.0678, 108.2208),
            new LocalDistrictPreset("ho chi minh", "Quận 1", "TP. Hồ Chí Minh", 10.7769, 106.7009),
            new LocalDistrictPreset("ha noi", "Quận Hoàn Kiếm", "Hà Nội", 21.0285, 105.8542));

    private final ObjectMapper objectMapper;
    private final String goongApiKey;
    private final HttpClient httpClient;

    public GeocodingService(
            ObjectMapper objectMapper,
            @Value("${flowerchain.geocoding.goong-api-key:}") String goongApiKey) {
        this.objectMapper = objectMapper;
        this.goongApiKey = goongApiKey == null ? "" : goongApiKey.trim();
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    }

    public GeocodeResult geocode(String rawQuery) {
        String query = rawQuery == null ? "" : rawQuery.trim();
        if (query.length() < 3 || query.length() > 255) {
            throw FlowerChainException.badRequest(
                    "INVALID_GEOCODE_QUERY", "Address query must be between 3 and 255 characters.");
        }

        if (!goongApiKey.isBlank()) {
            GeocodeResult live = callGoongMaps(query);
            if (live != null) {
                return live;
            }
        }

        return resolveLocalVietnamFallback(query);
    }

    private GeocodeResult callGoongMaps(String query) {
        try {
            String url = "https://rsapi.goong.io/geocode?address="
                    + URLEncoder.encode(query, StandardCharsets.UTF_8)
                    + "&api_key="
                    + URLEncoder.encode(goongApiKey, StandardCharsets.UTF_8);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                log.warn("Goong Maps geocode returned status={}", response.statusCode());
                return null;
            }
            JsonNode root = objectMapper.readTree(response.body());
            JsonNode first = root.path("results").path(0);
            JsonNode loc = first.path("geometry").path("location");
            if (loc.has("lat") && loc.has("lng")) {
                String formatted = first.path("formatted_address").asText(query);
                String district = first.path("compound").path("district").asText("");
                String city = first.path("compound").path("province").asText("");
                return new GeocodeResult(formatted, district, city, loc.path("lat").asDouble(), loc.path("lng").asDouble(), "goong-maps");
            }
        } catch (Exception ex) {
            log.warn("Goong Maps geocode request failed; falling back to local Vietnam presets: {}", ex.getMessage());
        }
        return null;
    }

    private GeocodeResult resolveLocalVietnamFallback(String query) {
        String folded = foldVietnamese(query);
        for (LocalDistrictPreset preset : VIETNAM_PRESETS) {
            if (folded.contains(preset.matchKey())) {
                return new GeocodeResult(query, preset.district(), preset.city(), preset.lat(), preset.lng(), "vietnam-local-fallback");
            }
        }
        throw FlowerChainException.notFound(
                "Could not resolve coordinates for '" + query + "'. Include a district or city (e.g. Quận 1, TP. Hồ Chí Minh) or configure FLOWERCHAIN_GOONG_API_KEY.");
    }

    private static String foldVietnamese(String input) {
        String normalized = Normalizer.normalize(input, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return normalized.replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT);
    }
}
