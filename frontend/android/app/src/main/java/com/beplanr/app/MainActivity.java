package com.beplanr.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.widget.Toast;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.net.URISyntaxException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public class MainActivity extends BridgeActivity {

    private static final Set<String> EXTERNAL_SCHEMES = new HashSet<>(
        Arrays.asList("upi", "tez", "phonepe", "paytmmp", "bhim", "credpay", "whatsapp", "tel", "mailto", "sms")
    );

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge != null) {
            this.bridge.setWebViewClient(
                new BridgeWebViewClient(this.bridge) {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        Uri url = request != null ? request.getUrl() : null;
                        if (url != null && handleExternalUri(view, url)) {
                            return true;
                        }
                        return super.shouldOverrideUrlLoading(view, request);
                    }
                }
            );
        }
    }

    /**
     * Launches Razorpay UPI intents (upi://, tez://, phonepe://, paytmmp://, bhim://, credpay://, intent://)
     * as well as WhatsApp/phone/email links natively instead of trying to load them inside WebView.
     */
    private boolean handleExternalUri(WebView view, Uri uri) {
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";

        if ("intent".equals(scheme)) {
            try {
                Intent intent = Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME);
                if (intent.resolveActivity(getPackageManager()) != null) {
                    startActivity(intent);
                    return true;
                }
                String fallbackUrl = intent.getStringExtra("browser_fallback_url");
                if (fallbackUrl != null && !fallbackUrl.isEmpty()) {
                    view.loadUrl(fallbackUrl);
                    return true;
                }
            } catch (URISyntaxException | ActivityNotFoundException ignored) {
                Toast.makeText(this, "No compatible app found to open this link.", Toast.LENGTH_SHORT).show();
                return true;
            }
            return true;
        }

        boolean isWhatsAppWeb = "https".equals(scheme) && ("wa.me".equals(host) || "api.whatsapp.com".equals(host));
        if (EXTERNAL_SCHEMES.contains(scheme) || isWhatsAppWeb) {
            try {
                Intent externalIntent = new Intent(Intent.ACTION_VIEW, uri);
                startActivity(externalIntent);
            } catch (ActivityNotFoundException ex) {
                Toast.makeText(this, "App not installed to handle this action.", Toast.LENGTH_SHORT).show();
            }
            return true;
        }

        return false;
    }
}
