package com.backend.controller;

import com.backend.dto.ResponseObject;
import com.backend.dto.response.community.CommunityResponse.Comment;
import com.backend.dto.response.community.CommunityResponse.Post;
import com.backend.dto.response.community.CommunityResponse.PostPage;
import com.backend.dto.response.community.CommunityResponse.PostRequest;
import com.backend.dto.response.community.CommunityResponse.Summary;
import com.backend.service.CommunityService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/community")
@RequiredArgsConstructor
public class CommunityController {

    private final CommunityService service;

    public record CommentRequest(String target, String body) {
    }

    @GetMapping("/summary")
    public ResponseObject<Summary> summary(@RequestParam(required = false) List<String> targets) {
        return ok(service.summary(targets));
    }

    @PutMapping("/likes")
    public ResponseObject<Boolean> like(@RequestParam String target) {
        service.like(target, true);
        return ok(true);
    }

    @DeleteMapping("/likes")
    public ResponseObject<Boolean> unlike(@RequestParam String target) {
        service.like(target, false);
        return ok(false);
    }

    @PutMapping("/follows")
    public ResponseObject<Boolean> follow(@RequestParam String target) {
        service.follow(target, true);
        return ok(true);
    }

    @DeleteMapping("/follows")
    public ResponseObject<Boolean> unfollow(@RequestParam String target) {
        service.follow(target, false);
        return ok(false);
    }

    @GetMapping("/comments")
    public ResponseObject<List<Comment>> comments(@RequestParam String target) {
        return ok(service.comments(target));
    }

    @PostMapping("/comments")
    public ResponseObject<List<Comment>> comment(@RequestBody CommentRequest request) {
        return ok(service.addComment(request.target(), request.body()));
    }

    @DeleteMapping("/comments/{id}")
    public ResponseObject<Boolean> deleteComment(@PathVariable Long id) {
        service.deleteComment(id);
        return ok(true);
    }

    /** Bảng tin: bài do client/freelancer đăng, mới nhất trước. Công khai. */
    @GetMapping("/posts")
    public ResponseObject<PostPage> posts(@RequestParam(required = false) Long before,
                                          @RequestParam(required = false) Long authorUserId,
                                          @RequestParam(required = false) Integer size) {
        return ok(service.posts(before, authorUserId, size));
    }

    @GetMapping("/posts/{id}")
    public ResponseObject<Post> post(@PathVariable Long id) {
        return ok(service.post(id));
    }

    @PostMapping("/posts")
    public ResponseObject<Post> createPost(@RequestBody PostRequest request) {
        return ok(service.createPost(request));
    }

    @PutMapping("/posts/{id}")
    public ResponseObject<Post> updatePost(@PathVariable Long id, @RequestBody PostRequest request) {
        return ok(service.updatePost(id, request));
    }

    @DeleteMapping("/posts/{id}")
    public ResponseObject<Boolean> deletePost(@PathVariable Long id) {
        service.deletePost(id);
        return ok(true);
    }

    private static <T> ResponseObject<T> ok(T data) {
        return ResponseObject.<T>builder().message("OK").status(200).data(data).build();
    }
}
