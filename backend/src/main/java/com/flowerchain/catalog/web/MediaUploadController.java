package com.flowerchain.catalog.web;

import com.flowerchain.catalog.application.MediaStorageService;
import com.flowerchain.catalog.application.MediaStorageService.UploadedMediaDto;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainException;
import java.io.IOException;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class MediaUploadController {

    private final MediaStorageService mediaStorageService;
    private final BranchAuthorizationGuard branchGuard;

    public MediaUploadController(MediaStorageService mediaStorageService, BranchAuthorizationGuard branchGuard) {
        this.mediaStorageService = mediaStorageService;
        this.branchGuard = branchGuard;
    }

    @PostMapping(value = "/api/v1/admin/media/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UploadedMediaDto uploadImage(@RequestParam("file") MultipartFile file) {
        branchGuard.requireAnyRole("SYSTEM_OWNER", "HEAD_OFFICE_ADMIN", "BRANCH_MANAGER", "DELIVERY_STAFF");
        try {
            return mediaStorageService.uploadImage(file.getContentType(), file.getBytes());
        } catch (IOException ex) {
            throw FlowerChainException.badRequest("INVALID_IMAGE_UPLOAD", "Could not read uploaded file.");
        }
    }

    @GetMapping("/api/v1/media/{fileName}")
    public ResponseEntity<byte[]> serveLocalImage(@PathVariable String fileName) {
        byte[] content = mediaStorageService.readLocalImage(fileName);
        MediaType type = fileName.endsWith(".png")
                ? MediaType.IMAGE_PNG
                : fileName.endsWith(".webp") ? MediaType.parseMediaType("image/webp") : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok()
                .contentType(type)
                .cacheControl(CacheControl.maxAge(java.time.Duration.ofDays(7)))
                .body(content);
    }
}
