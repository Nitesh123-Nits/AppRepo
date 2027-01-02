package com.example.secureapi;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Locale;
import java.util.Set;

/**
 * Check a user-supplied URL before calling it. Also turn off redirects in the HTTP client and block
 * private ranges at the network, because DNS can change between this check and the connection.
 */
public final class OutboundUrlPolicy {
    private final Set<String> allowedHosts;

    public OutboundUrlPolicy(Set<String> allowedHosts) { this.allowedHosts = Set.copyOf(allowedHosts); }

    public URI requireAllowed(String untrustedUrl) {
        URI uri;
        try {
            uri = URI.create(untrustedUrl);
        } catch (IllegalArgumentException e) {
            throw refused("not a valid URL");
        }
        if (!"https".equalsIgnoreCase(uri.getScheme())) throw refused("only https is allowed");
        if (uri.getRawUserInfo() != null) throw refused("credentials in the URL are not allowed");
        if (uri.getPort() != -1 && uri.getPort() != 443) throw refused("only port 443 is allowed");
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        if (!allowedHosts.contains(host)) throw refused("host is not on the list");
        try {
            for (InetAddress address : InetAddress.getAllByName(host))
                if (isInternal(address)) throw refused("host resolves to an internal address");
        } catch (UnknownHostException e) {
            throw refused("host does not resolve");
        }
        return uri;
    }

    static boolean isInternal(InetAddress a) {
        byte[] b = a.getAddress();
        boolean uniqueLocalV6 = b.length == 16 && (b[0] & 0xfe) == 0xfc;
        boolean sharedV4 = b.length == 4 && (b[0] & 0xff) == 100 && (b[1] & 0xc0) == 64;
        return a.isLoopbackAddress() || a.isAnyLocalAddress() || a.isLinkLocalAddress()
                || a.isSiteLocalAddress() || a.isMulticastAddress() || uniqueLocalV6 || sharedV4;
    }

    private static IllegalArgumentException refused(String reason) { return new IllegalArgumentException("URL refused: " + reason); }
}
