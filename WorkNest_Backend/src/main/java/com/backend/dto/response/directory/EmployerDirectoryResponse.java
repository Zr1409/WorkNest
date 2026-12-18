package com.backend.dto.response.directory;

import java.time.LocalDate;
import java.util.List;

/** Danh bạ thương hiệu và cách trình bày ảnh mẫu. */
public record EmployerDirectoryResponse(List<Brand> brands, List<Media> media) {

    public record Brand(String slug, String name, String industry, String website, String careersUrl,
                        Integer founded, String headquarters, Integer employeeCount, Integer employeeYear,
                        String factsUrl, String descriptionVi, String descriptionEn, String logoUrl,
                        String logoSourceUrl, String verification, LocalDate checkedOn, List<Image> images) {
    }

    public record Image(String path, String kind, String place, int width, int height, String year,
                        String author, String license, String licenseUrl, String sourceUrl) {
    }

    public record Media(String sourceUrl, String kind, String displayUrl, String coverKey, String brandSlug) {
    }
}
