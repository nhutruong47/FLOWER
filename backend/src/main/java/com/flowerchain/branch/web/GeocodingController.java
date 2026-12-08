package com.flowerchain.branch.web;

import com.flowerchain.branch.application.GeocodingService;
import com.flowerchain.branch.application.GeocodingService.GeocodeResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/storefront/geocode")
public class GeocodingController {

    private final GeocodingService geocodingService;

    public GeocodingController(GeocodingService geocodingService) {
        this.geocodingService = geocodingService;
    }

    @GetMapping
    public GeocodeResult geocode(@RequestParam("q") String query) {
        return geocodingService.geocode(query);
    }
}
