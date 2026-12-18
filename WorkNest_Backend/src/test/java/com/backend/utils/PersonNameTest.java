package com.backend.utils;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PersonNameTest {

    @Test
    void familyNameComesFirst() {
        assertEquals("Nguyễn Văn Tuấn", PersonName.of("Nguyễn Văn", "Tuấn"));
    }

    @Test
    void missingPartLeavesNoNullOrExtraSpace() {
        assertEquals("Quang", PersonName.of(null, "Quang"));
        assertEquals("Vũ", PersonName.of("Vũ ", null));
        assertEquals("", PersonName.of(null));
    }
}
