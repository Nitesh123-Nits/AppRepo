package io.github.nitesh123nits.bookshelf.model;

public record Book(String id, int position, String title, String subtitle, String authors, String edition,
                   String about, String color, String source) {}
