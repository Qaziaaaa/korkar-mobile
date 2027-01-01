import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Crosshair, Maximize2, Minus, Plus, X } from "lucide-react-native";
import { Modal, Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent, type WebViewProps } from "react-native-webview";

const RNWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;

export interface MapCoord {
  latitude: number;
  longitude: number;
}

export interface MapMarkerConfig extends MapCoord {
  label?: string;
}

export interface LeafletMapHandle {
  fitBounds: (coords?: MapCoord[], bottomPaddingPx?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
}

interface LeafletMapProps {
  mode: "picker" | "tracking";
  style?: StyleProp<ViewStyle>;
  center: MapCoord;
  zoom?: number;
  // Picker props
  selectedCoordinate?: MapCoord;
  onSelectCoordinate?: (coord: MapCoord) => void;
  // Tracking props
  customerMarker?: MapMarkerConfig;
  workerMarker?: MapMarkerConfig | null;
  polyline?: MapCoord[];
  bottomPaddingPx?: number;
}

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || "";

function buildInitialHtml(
  mode: "picker" | "tracking",
  center: MapCoord,
  zoom: number
): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #map { width: 100%; height: 100%; background: #f2f1ed; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .korkar-pin-wrap { display: flex; flex-direction: column; align-items: center; }
    .korkar-dot {
      width: 34px; height: 34px; border-radius: 999px;
      border: 2.5px solid #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.3);
      display: flex; align-items: center; justify-content: center;
      color: #FFFFFF; font-weight: 800; font-size: 13px;
    }
    .korkar-badge {
      margin-top: 3px; padding: 2px 6px; border-radius: 5px;
      color: #FFFFFF; font-size: 10px; font-weight: 800; white-space: nowrap;
      box-shadow: 0 1px 3px rgba(0,0,0,0.25);
    }
    .korkar-teardrop-wrap {
      display: flex; flex-direction: column; align-items: center;
      filter: drop-shadow(0 3px 4px rgba(0, 32, 24, 0.35));
    }
    .korkar-hint {
      position: fixed; left: 10px; bottom: 10px; z-index: 1000;
      background: rgba(255, 255, 255, 0.94); color: #002018;
      padding: 4px 10px; border-radius: 999px; font-size: 10.5px; font-weight: 700;
      border: 1px solid rgba(0, 55, 44, 0.14);
      box-shadow: 0 2px 6px rgba(0,0,0,0.12);
      pointer-events: none;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  ${mode === "picker" ? '<div class="korkar-hint">Tap or drag pin</div>' : ""}
  <script>
    var map = L.map('map', {
      center: [${center.latitude}, ${center.longitude}],
      zoom: ${zoom},
      zoomControl: false,
      attributionControl: false
    });
    ${
      MAPBOX_TOKEN
        ? `L.tileLayer('https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/512/{z}/{x}/{y}@2x?access_token=${MAPBOX_TOKEN}', {
      tileSize: 512,
      zoomOffset: -1,
      maxZoom: 20
    }).addTo(map);`
        : `L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(map);`
    }

    var mode = ${JSON.stringify(mode)};
    var pickerMarker = null;
    var customerMarker = null;
    var workerMarker = null;
    var routeOutline = null;
    var routeLine = null;

    function makeIcon(bg, letter, label, badgeBg) {
      var html = '<div class="korkar-pin-wrap">' +
        '<div class="korkar-dot" style="background:' + bg + ';">' + letter + '</div>' +
        (label ? '<div class="korkar-badge" style="background:' + (badgeBg || bg) + ';">' + label + '</div>' : '') +
        '</div>';
      return L.divIcon({
        className: '',
        html: html,
        iconSize: [70, 56],
        iconAnchor: [35, 17]
      });
    }

    function makeTeardropIcon() {
      var svg =
        '<div class="korkar-teardrop-wrap">' +
        '<svg width="36" height="44" viewBox="0 0 36 44" fill="none" xmlns="http://www.w3.org/2000/svg">' +
        '<path d="M18 2C9.163 2 2 9.163 2 18C2 28.5 18 42 18 42C18 42 34 28.5 34 18C34 9.163 26.837 2 18 2Z" fill="#00372c" stroke="#FFFFFF" stroke-width="2.5"/>' +
        '<circle cx="18" cy="17.5" r="5.5" fill="#fcaa33"/>' +
        '</svg>' +
        '</div>';
      return L.divIcon({
        className: '',
        html: svg,
        iconSize: [36, 44],
        iconAnchor: [18, 43]
      });
    }

    if (mode === 'picker') {
      pickerMarker = L.marker([${center.latitude}, ${center.longitude}], {
        draggable: true,
        icon: makeTeardropIcon()
      }).addTo(map);

      function emitCoord(latlng) {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'select',
            latitude: latlng.lat,
            longitude: latlng.lng
          }));
        }
      }

      pickerMarker.on('dragend', function(e) {
        emitCoord(e.target.getLatLng());
      });

      map.on('click', function(e) {
        pickerMarker.setLatLng(e.latlng);
        emitCoord(e.latlng);
      });
    }

    window.__setPickerCoord = function(lat, lng) {
      if (!pickerMarker) return;
      var cur = pickerMarker.getLatLng();
      if (Math.abs(cur.lat - lat) < 0.00001 && Math.abs(cur.lng - lng) < 0.00001) return;
      pickerMarker.setLatLng([lat, lng]);
      map.panTo([lat, lng]);
    };

    window.__updateTracking = function(data) {
      if (data.customer) {
        var cIcon = makeIcon('#002018', 'S', data.customer.label || 'Service', '#002018');
        if (!customerMarker) {
          customerMarker = L.marker([data.customer.latitude, data.customer.longitude], { icon: cIcon }).addTo(map);
        } else {
          customerMarker.setLatLng([data.customer.latitude, data.customer.longitude]);
          customerMarker.setIcon(cIcon);
        }
      }
      if (data.worker) {
        var wIcon = makeIcon('#00372c', 'T', data.worker.label || 'Tech', '#00372c');
        if (!workerMarker) {
          workerMarker = L.marker([data.worker.latitude, data.worker.longitude], { icon: wIcon }).addTo(map);
        } else {
          workerMarker.setLatLng([data.worker.latitude, data.worker.longitude]);
          workerMarker.setIcon(wIcon);
        }
      } else if (workerMarker) {
        map.removeLayer(workerMarker);
        workerMarker = null;
      }

      if (data.polyline && data.polyline.length > 1) {
        var latlngs = data.polyline.map(function(p) { return [p.latitude, p.longitude]; });
        if (!routeOutline) {
          routeOutline = L.polyline(latlngs, { color: '#FFFFFF', weight: 8, opacity: 0.95 }).addTo(map);
          routeLine = L.polyline(latlngs, { color: '#00372c', weight: 4.5, opacity: 1 }).addTo(map);
        } else {
          routeOutline.setLatLngs(latlngs);
          routeLine.setLatLngs(latlngs);
        }
      } else if (routeOutline) {
        map.removeLayer(routeOutline);
        map.removeLayer(routeLine);
        routeOutline = null;
        routeLine = null;
      }
    };

    window.__fitBounds = function(coords, bottomPad) {
      if (!coords || coords.length === 0) return;
      if (coords.length === 1) {
        map.setView([coords[0].latitude, coords[0].longitude], 15);
        return;
      }
      var bounds = L.latLngBounds(coords.map(function(c) { return [c.latitude, c.longitude]; }));
      map.fitBounds(bounds, {
        paddingTopLeft: [40, 40],
        paddingBottomRight: [40, Math.max(40, bottomPad || 40)],
        animate: true
      });
    };

    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
    }
  </script>
</body>
</html>`;
}

export const LeafletMap = forwardRef<LeafletMapHandle, LeafletMapProps>(
  function LeafletMap(
    {
      mode,
      style,
      center,
      zoom,
      selectedCoordinate,
      onSelectCoordinate,
      customerMarker,
      workerMarker,
      polyline,
      bottomPaddingPx = 40,
    },
    ref
  ) {
    const webRef = useRef<WebView>(null);
    const [ready, setReady] = useState(false);
    const [expanded, setExpanded] = useState(false);

    // Freeze initial HTML so WebView never reloads on state updates
    const html = useMemo(
      () =>
        buildInitialHtml(
          mode,
          selectedCoordinate ?? center,
          zoom ?? (mode === "picker" ? 15 : 14)
        ),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [mode]
    );

    const pushTrackingData = () => {
      if (!ready || mode !== "tracking") return;
      const payload = JSON.stringify({
        customer: customerMarker ?? null,
        worker: workerMarker ?? null,
        polyline: polyline ?? [],
      });
      webRef.current?.injectJavaScript(
        `window.__updateTracking && window.__updateTracking(${payload}); true;`
      );
    };

    useEffect(() => {
      if (!ready || mode !== "picker" || !selectedCoordinate) return;
      webRef.current?.injectJavaScript(
        `window.__setPickerCoord && window.__setPickerCoord(${selectedCoordinate.latitude}, ${selectedCoordinate.longitude}); true;`
      );
    }, [ready, mode, selectedCoordinate?.latitude, selectedCoordinate?.longitude]);

    useEffect(() => {
      pushTrackingData();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      ready,
      mode,
      customerMarker?.latitude,
      customerMarker?.longitude,
      customerMarker?.label,
      workerMarker?.latitude,
      workerMarker?.longitude,
      workerMarker?.label,
      polyline,
    ]);

    useEffect(() => {
      if (!ready || mode !== "tracking") return;
      const pts: MapCoord[] = [];
      if (customerMarker) pts.push(customerMarker);
      if (workerMarker) pts.push(workerMarker);
      if (pts.length > 0) {
        webRef.current?.injectJavaScript(
          `window.__fitBounds && window.__fitBounds(${JSON.stringify(pts)}, ${bottomPaddingPx}); true;`
        );
      }
      // Only auto-fit once when map becomes ready or worker appears
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, Boolean(workerMarker)]);

    useImperativeHandle(ref, () => ({
      fitBounds: (coords, pad) => {
        const pts =
          coords && coords.length > 0
            ? coords
            : [
                ...(customerMarker ? [customerMarker] : []),
                ...(workerMarker ? [workerMarker] : []),
              ];
        if (pts.length === 0) return;
        webRef.current?.injectJavaScript(
          `window.__fitBounds && window.__fitBounds(${JSON.stringify(pts)}, ${pad ?? bottomPaddingPx}); true;`
        );
      },
      zoomIn: () => {
        webRef.current?.injectJavaScript(`map && map.zoomIn(); true;`);
      },
      zoomOut: () => {
        webRef.current?.injectJavaScript(`map && map.zoomOut(); true;`);
      },
    }));

    const handleMessage = (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg?.type === "ready") {
          setReady(true);
        } else if (
          msg?.type === "select" &&
          typeof msg.latitude === "number" &&
          typeof msg.longitude === "number"
        ) {
          onSelectCoordinate?.({
            latitude: msg.latitude,
            longitude: msg.longitude,
          });
        }
      } catch {
        // Ignore malformed bridge messages
      }
    };

    if (mode !== "picker") {
      return (
        <RNWebView
          ref={webRef}
          source={{ html }}
          style={[{ flex: 1, backgroundColor: "#f2f1ed" }, style]}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={["*"]}
          scrollEnabled={false}
          nestedScrollEnabled
        />
      );
    }

    return (
      <View style={[{ flex: 1, position: "relative", backgroundColor: "#f2f1ed" }, style]}>
        <RNWebView
          ref={webRef}
          source={{ html }}
          style={{ flex: 1, backgroundColor: "#f2f1ed" }}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={["*"]}
          scrollEnabled={false}
          nestedScrollEnabled
        />

        {/* Sleek Top-Right Expand Button */}
        <Pressable
          onPress={() => setExpanded(true)}
          accessibilityLabel="Expand map"
          style={{
            position: "absolute",
            top: 10,
            right: 10,
            width: 34,
            height: 34,
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.95)",
            borderWidth: 1,
            borderColor: "rgba(0,55,44,0.14)",
            alignItems: "center",
            justifyContent: "center",
            shadowColor: "#002018",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.14,
            shadowRadius: 4,
            elevation: 3,
          }}
        >
          <Maximize2 size={15} color="#00372c" />
        </Pressable>

        {/* Sleek Bottom-Right Zoom Controls */}
        <View
          style={{
            position: "absolute",
            bottom: 10,
            right: 10,
            borderRadius: 12,
            backgroundColor: "rgba(255,255,255,0.95)",
            borderWidth: 1,
            borderColor: "rgba(0,55,44,0.14)",
            overflow: "hidden",
            shadowColor: "#002018",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.14,
            shadowRadius: 4,
            elevation: 3,
          }}
        >
          <Pressable
            onPress={() => webRef.current?.injectJavaScript(`map && map.zoomIn(); true;`)}
            style={{
              width: 34,
              height: 32,
              alignItems: "center",
              justifyContent: "center",
              borderBottomWidth: 1,
              borderBottomColor: "#e2e8f0",
            }}
          >
            <Plus size={15} color="#00372c" />
          </Pressable>
          <Pressable
            onPress={() => webRef.current?.injectJavaScript(`map && map.zoomOut(); true;`)}
            style={{
              width: 34,
              height: 32,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Minus size={15} color="#00372c" />
          </Pressable>
        </View>

        {/* Bottom-Sheet Expanded Map Modal (80% height, leaves top 20% dimmed) */}
        <Modal
          visible={expanded}
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setExpanded(false)}
        >
          <View
            style={{
              flex: 1,
              justifyContent: "flex-end",
              backgroundColor: "rgba(0, 32, 24, 0.45)",
            }}
          >
            <Pressable
              style={{ flex: 1 }}
              onPress={() => setExpanded(false)}
              accessibilityLabel="Close expanded map"
            />
            <SafeAreaView
              edges={["bottom"]}
              style={{
                height: "80%",
                backgroundColor: "#ffffff",
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                overflow: "hidden",
              }}
            >
              {/* Drag Handle */}
              <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 4 }}>
                <View
                  style={{
                    width: 40,
                    height: 4,
                    borderRadius: 999,
                    backgroundColor: "#cbd5e1",
                  }}
                />
              </View>

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: "#e2e8f0",
                }}
              >
                <Text style={{ fontSize: 16, fontWeight: "800", color: "#002018" }}>
                  Pin Service Location
                </Text>
                <Pressable
                  onPress={() => setExpanded(false)}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 999,
                    backgroundColor: "#f1f5f9",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <X size={18} color="#404945" />
                </Pressable>
              </View>

              <View style={{ flex: 1, position: "relative" }}>
                <FullscreenPickerWebView
                  center={selectedCoordinate ?? center}
                  zoom={16}
                  selectedCoordinate={selectedCoordinate ?? center}
                  onSelectCoordinate={onSelectCoordinate}
                />
              </View>

              <View
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  borderTopWidth: 1,
                  borderTopColor: "#e2e8f0",
                  backgroundColor: "#ffffff",
                }}
              >
                <Pressable
                  onPress={() => setExpanded(false)}
                  style={{
                    height: 48,
                    borderRadius: 999,
                    backgroundColor: "#00372c",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 14.5, fontWeight: "700", color: "#ffffff" }}>
                    Confirm Pin Location
                  </Text>
                </Pressable>
              </View>
            </SafeAreaView>
          </View>
        </Modal>
      </View>
    );
  }
);

function FullscreenPickerWebView({
  center,
  zoom,
  selectedCoordinate,
  onSelectCoordinate,
}: {
  center: MapCoord;
  zoom: number;
  selectedCoordinate: MapCoord;
  onSelectCoordinate?: (coord: MapCoord) => void;
}) {
  const fullRef = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const html = useMemo(() => buildInitialHtml("picker", center, zoom), []);

  useEffect(() => {
    if (!ready) return;
    fullRef.current?.injectJavaScript(
      `window.__setPickerCoord && window.__setPickerCoord(${selectedCoordinate.latitude}, ${selectedCoordinate.longitude}); true;`
    );
  }, [ready, selectedCoordinate.latitude, selectedCoordinate.longitude]);

  return (
    <View style={{ flex: 1, position: "relative", backgroundColor: "#f2f1ed" }}>
      <RNWebView
        ref={fullRef}
        source={{ html }}
        style={{ flex: 1, backgroundColor: "#f2f1ed" }}
        onMessage={(event: WebViewMessageEvent) => {
          try {
            const msg = JSON.parse(event.nativeEvent.data);
            if (msg?.type === "ready") setReady(true);
            else if (
              msg?.type === "select" &&
              typeof msg.latitude === "number" &&
              typeof msg.longitude === "number"
            ) {
              onSelectCoordinate?.({ latitude: msg.latitude, longitude: msg.longitude });
            }
          } catch {}
        }}
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={["*"]}
      />

      {/* Recenter + Zoom Controls in Expanded Map */}
      <View
        style={{
          position: "absolute",
          right: 14,
          bottom: 16,
          gap: 10,
          alignItems: "center",
        }}
      >
        <Pressable
          onPress={() => {
            fullRef.current?.injectJavaScript(
              `map && map.setView([${selectedCoordinate.latitude}, ${selectedCoordinate.longitude}], 16, { animate: true }); true;`
            );
          }}
          accessibilityLabel="Recenter map to pin"
          style={{
            width: 42,
            height: 42,
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.96)",
            borderWidth: 1,
            borderColor: "rgba(0,55,44,0.16)",
            alignItems: "center",
            justifyContent: "center",
            shadowColor: "#002018",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.16,
            shadowRadius: 5,
            elevation: 4,
          }}
        >
          <Crosshair size={18} color="#00372c" />
        </Pressable>

        <View
          style={{
            borderRadius: 12,
            backgroundColor: "rgba(255,255,255,0.96)",
            borderWidth: 1,
            borderColor: "rgba(0,55,44,0.16)",
            overflow: "hidden",
            shadowColor: "#002018",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.16,
            shadowRadius: 5,
            elevation: 4,
          }}
        >
          <Pressable
            onPress={() => fullRef.current?.injectJavaScript(`map && map.zoomIn(); true;`)}
            style={{
              width: 42,
              height: 38,
              alignItems: "center",
              justifyContent: "center",
              borderBottomWidth: 1,
              borderBottomColor: "#e2e8f0",
            }}
          >
            <Plus size={16} color="#00372c" />
          </Pressable>
          <Pressable
            onPress={() => fullRef.current?.injectJavaScript(`map && map.zoomOut(); true;`)}
            style={{
              width: 42,
              height: 38,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Minus size={16} color="#00372c" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
