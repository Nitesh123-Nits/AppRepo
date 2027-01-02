package io.github.nitesh123nits.kaushal.model;

/** A submission with its author, as needed for a decision. */
public record SubmissionRow(long id, long authorId, String slug, String version, String status, int revision, String draft) {
    public boolean isOpen() { return status.equals("PENDING") || status.equals("CHANGES_REQUESTED"); }
}
