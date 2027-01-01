import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { StyleProp, ViewStyle } from "react-native";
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
    html, body, #map { width: 100%; height: 100%; background: #eeeeec; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .leaflet-control-attribution { font-size: 9px !important; background: rgba(255,255,255,0.75) !important; }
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
      position: fixed; left: 8px; bottom: 8px; z-index: 1000;
      background: rgba(255, 255, 255, 0.94); color: #002018;
      padding: 4px 9px; border-radius: 999px; font-size: 10.5px; font-weight: 700;
      border: 1px solid rgba(0, 55, 44, 0.15);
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
      zoomControl: ${mode === "picker" ? "true" : "false"}
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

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

    return (
      <RNWebView
        ref={webRef}
        source={{ html }}
        style={[{ flex: 1, backgroundColor: "#eeeeec" }, style]}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={["*"]}
        scrollEnabled={false}
        nestedScrollEnabled
      />
    );
  }
);
