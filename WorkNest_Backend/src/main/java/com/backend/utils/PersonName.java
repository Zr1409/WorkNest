package com.backend.utils;

import com.backend.entity.child.account.User;

/** Một cách ghép tên người cho mọi API: họ (lastName) trước, tên (firstName) sau. */
public final class PersonName {

    private PersonName() {
    }

    public static String of(User user) {
        return user == null ? "" : of(user.getLastName(), user.getFirstName());
    }

    public static String of(String lastName, String firstName) {
        String last = lastName == null ? "" : lastName.trim();
        String first = firstName == null ? "" : firstName.trim();
        return (last + " " + first).trim();
    }
}
