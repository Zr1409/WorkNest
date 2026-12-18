package com.backend.repository;

import com.backend.dto.response.directory.EmployerDirectoryResponse.Brand;
import com.backend.dto.response.directory.EmployerDirectoryResponse.Image;
import com.backend.dto.response.directory.EmployerDirectoryResponse.Media;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Bảng tra cứu chỉ đọc, không có vòng đời entity nên dùng JDBC. */
@Repository
@RequiredArgsConstructor
public class EmployerDirectoryRepository {

    private final JdbcTemplate jdbc;

    public List<Brand> brands() {
        Map<String, List<Image>> images = new HashMap<>();
        jdbc.query("SELECT * FROM employer_brand_images ORDER BY brand_slug, sort_order", rs -> {
            images.computeIfAbsent(rs.getString("brand_slug"), key -> new ArrayList<>()).add(new Image(
                    rs.getString("path"), rs.getString("kind"), rs.getString("place"), rs.getInt("width"),
                    rs.getInt("height"), rs.getString("taken_year"), rs.getString("author"), rs.getString("license"),
                    rs.getString("license_url"), rs.getString("source_url")));
        });
        return jdbc.query("SELECT * FROM employer_brands ORDER BY sort_order", (rs, row) -> new Brand(
                rs.getString("slug"), rs.getString("name"), rs.getString("industry"), rs.getString("website"),
                rs.getString("careers_url"), rs.getObject("founded", Integer.class), rs.getString("headquarters"),
                rs.getObject("employee_count", Integer.class), rs.getObject("employee_year", Integer.class),
                rs.getString("facts_url"), rs.getString("description_vi"), rs.getString("description_en"),
                rs.getString("logo_url"), rs.getString("logo_source_url"), rs.getString("verification"),
                rs.getDate("checked_on").toLocalDate(), images.getOrDefault(rs.getString("slug"), List.of())));
    }

    public List<Media> media() {
        return jdbc.query("SELECT * FROM sample_media", (rs, row) -> new Media(rs.getString("source_url"),
                rs.getString("kind"), rs.getString("display_url"), rs.getString("cover_key"), rs.getString("brand_slug")));
    }
}
