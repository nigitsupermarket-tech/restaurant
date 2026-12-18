package com.littlesicily.orders;

import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Sends raw ESC/POS bytes to a Wi-Fi thermal printer (TCP, normally port 9100).
 * The web page builds the slip; this plugin only moves the bytes to the printer on the local network.
 * One printer job at a time (a single worker thread), so two slips can never be mixed on the wire.
 */
@CapacitorPlugin(name = "TcpPrinter")
public class TcpPrinterPlugin extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void send(final PluginCall call) {
        final String host = call.getString("host");
        final Integer portArg = call.getInt("port", 9100);
        final String data = call.getString("data");
        final Integer timeoutArg = call.getInt("timeoutMs", 6000);
        final int port = portArg == null ? 9100 : portArg;
        final int timeout = timeoutArg == null ? 6000 : timeoutArg;

        if (host == null || host.trim().isEmpty()) { call.reject("No printer address"); return; }
        if (port < 1 || port > 65535) { call.reject("Invalid printer port"); return; }
        if (data == null || data.isEmpty()) { call.reject("Nothing to print"); return; }

        worker.execute(new Runnable() {
            @Override public void run() {
                Socket socket = new Socket();
                try {
                    InetAddress address = InetAddress.getByName(host.trim());
                    // only printers on the local network: the page cannot use this to reach the wider internet
                    if (!(address.isSiteLocalAddress() || address.isLinkLocalAddress() || address.isLoopbackAddress())) {
                        call.reject("That address is not on the local network");
                        return;
                    }
                    byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                    if (bytes.length > 2000000) { call.reject("The slip is too large"); return; }
                    socket.connect(new InetSocketAddress(address, port), timeout);
                    socket.setSoTimeout(timeout);
                    OutputStream out = socket.getOutputStream();
                    out.write(bytes);
                    out.flush();
                    try { Thread.sleep(150); } catch (InterruptedException ignored) { Thread.currentThread().interrupt(); }
                    JSObject result = new JSObject();
                    result.put("bytes", bytes.length);
                    call.resolve(result);
                } catch (Exception e) {
                    call.reject("Could not reach the printer: " + e.getMessage());
                } finally {
                    try { socket.close(); } catch (Exception ignored) { }
                }
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdownNow();
    }
}
