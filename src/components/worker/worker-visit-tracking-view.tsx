import React, { useEffect, useMemo, useRef, useState } from "react";
import * as Linking from "expo-linking";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import {
  AlertTriangle,
  CheckCircle2,
  Headphones,
  Home,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Star,
  User,
  X,
} from "lucide-react-native";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  arriveAtDoorstep,
  cancelWorkerJob,
  resolveWorkerMediaUrl,
  trackWorkerLocation,
  type WorkerJobItem,
} from "@/features/worker/worker-api";
import { WORKERFIX_CONFIG } from "@/lib/config";
import { formatRs } from "@/lib/money";

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

type LatLng = { latitude: number; longitude: number };
const osrmRouteCache = new Map<string, LatLng[]>();

export function WorkerVisitTrackingView({
  job,
  onArrived,
  onCancelled,
}: {
  job: WorkerJobItem;
  onArrived: (otp?: string) => void;
  onCancelled: () => void;
}) {
  const router = useRouter();
  const mapRef = useRef<MapView>(null);

  const customerLat =
    typeof job.latitude === "number" && job.latitude !== 0 ? job.latitude : 34.0048;
  const customerLng =
    typeof job.longitude === "number" && job.longitude !== 0 ? job.longitude : 71.5113;

  const [workerLat, setWorkerLat] = useState(Number((customerLat - 0.015).toFixed(6)));
  const [workerLng, setWorkerLng] = useState(Number((customerLng - 0.012).toFixed(6)));
  const routeCacheKey = `${job.id}:${customerLat.toFixed(4)},${customerLng.toFixed(4)}`;
  const [routeCoords, setRouteCoords] = useState<LatLng[]>(
    () => osrmRouteCache.get(routeCacheKey) ?? []
  );
  const lastFetchedOriginRef = useRef<LatLng | null>(null);
  const [zoomDelta, setZoomDelta] = useState(0.035);
  const [arriving, setArriving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  // Real-time GPS tracking every 5 seconds
  useEffect(() => {
    let active = true;
    const syncGps = async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== "granted" || !active) return;
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!active) return;
        setWorkerLat(pos.coords.latitude);
        setWorkerLng(pos.coords.longitude);
        void trackWorkerLocation(job.id, pos.coords.latitude, pos.coords.longitude).catch(
          () => {}
        );
      } catch {
        // Fallback coordinates retained
      }
    };
    void syncGps();
    const timer = setInterval(() => void syncGps(), 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [job.id]);

  // Fetch real OSRM road route between worker and customer (cached across Chat navigation + throttled)
  useEffect(() => {
    let cancelled = false;
    const prev = lastFetchedOriginRef.current;
    const movedKm = prev ? haversineKm(prev.latitude, prev.longitude, workerLat, workerLng) : Infinity;
    const cached = osrmRouteCache.get(routeCacheKey);
    if (cached && cached.length > 1 && routeCoords.length <= 1) {
      setRouteCoords(cached);
    }
    if (prev && movedKm < 0.08 && (routeCoords.length > 1 || (cached && cached.length > 1))) {
      return;
    }

    const fetchRoute = async (attempt = 0): Promise<void> => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${workerLng},${workerLat};${customerLng},${customerLat}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`OSRM ${res.status}`);
        const json = (await res.json()) as {
          routes?: Array<{ geometry?: { coordinates?: Array<[number, number]> } }>;
        };
        const raw = json?.routes?.[0]?.geometry?.coordinates;
        if (!cancelled && Array.isArray(raw) && raw.length > 1) {
          const pts = raw.map(([lng, lat]) => ({ latitude: lat, longitude: lng }));
          osrmRouteCache.set(routeCacheKey, pts);
          lastFetchedOriginRef.current = { latitude: workerLat, longitude: workerLng };
          setRouteCoords(pts);
          mapRef.current?.fitToCoordinates(pts, {
            edgePadding: { top: 90, right: 60, bottom: 90, left: 60 },
            animated: true,
          });
        }
      } catch {
        if (!cancelled && attempt < 2) {
          setTimeout(() => {
            if (!cancelled) void fetchRoute(attempt + 1);
          }, 1500 * (attempt + 1));
        }
      }
    };
    void fetchRoute();
    return () => {
      cancelled = true;
    };
  }, [workerLat, workerLng, customerLat, customerLng, routeCacheKey]);

  const distanceKm = useMemo(
    () => haversineKm(workerLat, workerLng, customerLat, customerLng),
    [workerLat, workerLng, customerLat, customerLng]
  );
  const isAtDoorstep = distanceKm <= 0.05;
  const distanceText = isAtDoorstep ? "At Doorstep" : `${distanceKm.toFixed(1)} km`;
  const etaMins = Math.max(1, Math.round((distanceKm / 30) * 60));
  const etaText = isAtDoorstep ? "Arrived" : `~${etaMins} mins away`;

  const customerName = job.customer?.name || "Customer";
  const customerFirst = customerName.split(" ")[0] || "Customer";
  const visitFee =
    job.lockedVisitCharge ?? job.suggestedVisitCharge ?? job.visitCharge ?? 500;
  const visitId = job.visitId || job.id;

  const activePolyline =
    routeCoords.length > 1
      ? routeCoords
      : [
          { latitude: workerLat, longitude: workerLng },
          { latitude: customerLat, longitude: customerLng },
        ];

  const recenter = () => {
    mapRef.current?.fitToCoordinates(activePolyline, {
      edgePadding: { top: 80, right: 60, bottom: 80, left: 60 },
      animated: true,
    });
  };

  const handleZoom = (factor: number) => {
    const next = Math.max(0.004, Math.min(0.25, zoomDelta * factor));
    setZoomDelta(next);
    mapRef.current?.animateToRegion(
      {
        latitude: (workerLat + customerLat) / 2,
        longitude: (workerLng + customerLng) / 2,
        latitudeDelta: next,
        longitudeDelta: next,
      },
      250
    );
  };

  const handleArrivedPress = async () => {
    setArriving(true);
    setErrorMsg(null);
    try {
      const res = await arriveAtDoorstep(visitId);
      onArrived(res?.otp || res?.arrivalOtp || job.arrivalOtp);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not mark arrival at doorstep"
      );
    } finally {
      setArriving(false);
    }
  };

  const handleConfirmCancel = async () => {
    const trimmed = cancelReason.trim();
    if (!trimmed) {
      setCancelError("Please select a quick reason or enter why you need to cancel.");
      return;
    }
    setCancelError(null);
    setCancelling(true);
    try {
      await cancelWorkerJob(job.id, trimmed);
      setCancelOpen(false);
      setCancelReason("");
      onCancelled();
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : "Failed to cancel visit");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#f4f4f2" }}>
      {/* Upper Map Area */}
      <View style={{ flex: 1, position: "relative" }}>
        <MapView
          ref={mapRef}
          style={{ flex: 1 }}
          mapType="standard"
          onMapReady={recenter}
          initialRegion={{
            latitude: (workerLat + customerLat) / 2,
            longitude: (workerLng + customerLng) / 2,
            latitudeDelta: zoomDelta,
            longitudeDelta: zoomDelta,
          }}
        >
          <Polyline
            key={`outline-${routeCoords.length > 1 ? routeCoords.length : "straight"}`}
            coordinates={activePolyline}
            strokeColor="#FFFFFF"
            strokeWidth={8}
          />
          <Polyline
            key={`line-${routeCoords.length > 1 ? routeCoords.length : "straight"}`}
            coordinates={activePolyline}
            strokeColor="#00372c"
            strokeWidth={4.5}
          />

          {/* Customer Destination Pin (Teardrop Navy #002018) */}
          <Marker coordinate={{ latitude: customerLat, longitude: customerLng }}>
            <View style={{ alignItems: "center" }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderTopLeftRadius: 18,
                  borderTopRightRadius: 18,
                  borderBottomRightRadius: 18,
                  borderBottomLeftRadius: 0,
                  transform: [{ rotate: "-45deg" }],
                  backgroundColor: "#002018",
                  borderWidth: 2.5,
                  borderColor: "#FFFFFF",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View style={{ transform: [{ rotate: "45deg" }] }}>
                  <Home size={16} color="#FFFFFF" />
                </View>
              </View>
              <View
                style={{
                  marginTop: 4,
                  backgroundColor: "#002018",
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 5,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.25)",
                }}
              >
                <Text style={{ fontSize: 9.5, fontWeight: "800", color: "#FFFFFF" }}>
                  {customerFirst}
                </Text>
              </View>
            </View>
          </Marker>

          {/* Worker YOU Pin (Navy #002018 circle + Teal #00372c YOU badge) */}
          <Marker coordinate={{ latitude: workerLat, longitude: workerLng }}>
            <View style={{ alignItems: "center", justifyContent: "center" }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 999,
                  backgroundColor: "rgba(15, 139, 141, 0.25)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 999,
                    backgroundColor: "#002018",
                    borderWidth: 2.5,
                    borderColor: "#FFFFFF",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <User size={18} color="#FFFFFF" />
                </View>
              </View>
              <View
                style={{
                  marginTop: -6,
                  backgroundColor: "#00372c",
                  paddingHorizontal: 5,
                  paddingVertical: 1,
                  borderRadius: 4,
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.4)",
                }}
              >
                <Text style={{ fontSize: 8.5, fontWeight: "900", color: "#FFFFFF" }}>
                  YOU
                </Text>
              </View>
            </View>
          </Marker>
        </MapView>

        {/* Top Floating Controls: Cancel visit (left) & Support Headphones (right) */}
        <SafeAreaView
          edges={["top"]}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            paddingHorizontal: 14,
            paddingTop: 8,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
          pointerEvents="box-none"
        >
          <Pressable
            onPress={() => setCancelOpen(true)}
            style={{
              backgroundColor: "rgba(255,255,255,0.95)",
              borderRadius: 999,
              borderWidth: 1,
              borderColor: "rgba(226,232,240,0.9)",
              paddingHorizontal: 14,
              paddingVertical: 8,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "800", color: "#404945" }}>
              Cancel visit
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              void Linking.openURL(`https://wa.me/${WORKERFIX_CONFIG.rawWhatsapp}`)
            }
            style={{
              width: 36,
              height: 36,
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.95)",
              borderWidth: 1,
              borderColor: "rgba(226,232,240,0.9)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Headphones size={17} color="#002018" />
          </Pressable>
        </SafeAreaView>

        {/* Right Side Map Zoom / Recenter Controls */}
        <View
          style={{
            position: "absolute",
            top: 96,
            right: 14,
            gap: 6,
          }}
        >
          <Pressable
            onPress={() => handleZoom(0.65)}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: "rgba(255,255,255,0.95)",
              borderWidth: 1,
              borderColor: "#c0c8c4",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: "800", color: "#1a1c1b" }}>+</Text>
          </Pressable>
          <Pressable
            onPress={() => handleZoom(1.45)}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: "rgba(255,255,255,0.95)",
              borderWidth: 1,
              borderColor: "#c0c8c4",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: "800", color: "#1a1c1b" }}>−</Text>
          </Pressable>
          <Pressable
            onPress={recenter}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: "rgba(255,255,255,0.95)",
              borderWidth: 1,
              borderColor: "#c0c8c4",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MapPin size={15} color="#00372c" />
          </Pressable>
        </View>

        {/* Bottom-Left Floating Navigate in Google Maps Pill */}
        <Pressable
          onPress={() =>
            void Linking.openURL(
              `https://www.google.com/maps/dir/?api=1&origin=${workerLat},${workerLng}&destination=${customerLat},${customerLng}`
            )
          }
          style={{
            position: "absolute",
            bottom: 28,
            left: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            backgroundColor: "#002018",
            borderRadius: 999,
            paddingHorizontal: 16,
            paddingVertical: 10,
          }}
        >
          <View style={{ transform: [{ rotate: "45deg" }] }}>
            <Navigation size={14} color="#FFFFFF" fill="#FFFFFF" />
          </View>
          <Text style={{ fontSize: 12, fontWeight: "800", color: "#FFFFFF" }}>
            Navigate in Google Maps
          </Text>
        </Pressable>
      </View>

      {/* Bottom Sheet matching Reference Image 100% */}
      <SafeAreaView
        edges={["bottom"]}
        style={{
          backgroundColor: "#FFFFFF",
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          marginTop: -18,
          borderTopWidth: 1,
          borderTopColor: "rgba(226, 232, 240, 0.9)",
          paddingHorizontal: 16,
          paddingTop: 10,
          paddingBottom: 14,
          gap: 12,
        }}
      >
        {/* Drag Handle */}
        <View
          style={{
            width: 40,
            height: 4,
            borderRadius: 999,
            backgroundColor: "#c0c8c4",
            alignSelf: "center",
          }}
        />

        {errorMsg ? (
          <View className="flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5">
            <AlertTriangle size={15} color="#ba1a1a" />
            <Text className="flex-1 text-xs font-medium text-rose-700">{errorMsg}</Text>
          </View>
        ) : null}

        {/* Customer + Destination + Call/Chat Row */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 54, alignItems: "center" }}>
            <Avatar
              uri={resolveWorkerMediaUrl(job.customer?.avatarUrl)}
              name={customerName}
              size={48}
            />
            <Text
              style={{ fontSize: 12, fontWeight: "800", color: "#1a1c1b", marginTop: 4 }}
              numberOfLines={1}
            >
              {customerFirst}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 2, marginTop: 1 }}>
              <Star size={10} color="#855400" fill="#855400" />
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#855400" }}>
                {(job.customer?.rating ?? 0).toFixed(0)}
              </Text>
              <Text style={{ fontSize: 10, color: "#707975" }}>
                ({job.customer?.reviewCount ?? 0})
              </Text>
            </View>
          </View>

          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 8,
                  backgroundColor: "#bbeddc",
                  borderWidth: 1,
                  borderColor: "#9fd1c1",
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: 2,
                }}
              >
                <MapPin size={13} color="#00372c" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: "800", color: "#1a1c1b" }} numberOfLines={1}>
                  {job.area || "University Town"}
                </Text>
                <Text style={{ fontSize: 11, color: "#404945", lineHeight: 15 }} numberOfLines={2}>
                  {job.address || job.area || "Peshawar"}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 32 }}>
              <View style={{ transform: [{ rotate: "45deg" }] }}>
                <Navigation size={11} color="#00372c" fill="#00372c" />
              </View>
              <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#00372c" }}>
                {distanceText}
              </Text>
              <Text style={{ fontSize: 10.5, color: "#707975" }}>·</Text>
              <Text style={{ fontSize: 10.5, fontWeight: "600", color: "#404945" }}>
                {etaText}
              </Text>
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Pressable
              onPress={() => {
                if (job.customer?.phone) {
                  void Linking.openURL(`tel:${job.customer.phone}`);
                }
              }}
              style={{
                width: 42,
                height: 42,
                borderRadius: 999,
                backgroundColor: "#2a6959",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Phone size={18} color="#FFFFFF" />
            </Pressable>

            <Pressable
              onPress={() => router.push(`/(worker)/chat?jobId=${job.id}`)}
              style={{
                width: 42,
                height: 42,
                borderRadius: 999,
                backgroundColor: "#00372c",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <MessageCircle size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        {/* Agreed Visit Fee Row */}
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: "#f4f4f2",
            paddingTop: 10,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 999,
              backgroundColor: "#bbeddc",
              borderWidth: 1,
              borderColor: "#9fd1c1",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 10, fontWeight: "900", color: "#00372c" }}>Rs</Text>
          </View>
          <Text style={{ fontSize: 15, fontWeight: "900", color: "#002018" }}>
            {formatRs(visitFee)}{" "}
            <Text style={{ fontSize: 12, fontWeight: "500", color: "#707975" }}>
              · Agreed Visit Fee
            </Text>
          </Text>
        </View>

        {/* Primary CTA: I'm here (Doorstep) */}
        <Pressable
          disabled={arriving}
          onPress={() => void handleArrivedPress()}
          style={{
            borderRadius: 16,
            overflow: "hidden",
            height: 52,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#002018",
            opacity: arriving ? 0.8 : 1,
          }}
        >
          <Svg
            width="100%"
            height="100%"
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          >
            <Defs>
              <LinearGradient id="doorstepGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#002018" />
                <Stop offset="100%" stopColor="#00372c" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#doorstepGrad)" />
          </Svg>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {arriving ? (
              <ActivityIndicator size="small" color="#9fd1c1" />
            ) : (
              <CheckCircle2 size={18} color="#9fd1c1" />
            )}
            <Text style={{ fontSize: 16, fontWeight: "800", color: "#FFFFFF" }}>
              {arriving ? "Notifying Customer..." : "I'm here (Doorstep)"}
            </Text>
          </View>
        </Pressable>
      </SafeAreaView>

      {/* Cancel Visit Modal */}
      <Modal
        visible={cancelOpen}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setCancelOpen(false)}
      >
        <Pressable
          onPress={() => setCancelOpen(false)}
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            padding: 20,
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 370,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: "#c0c8c4",
              backgroundColor: "#FFFFFF",
              padding: 20,
              gap: 14,
              shadowColor: "#002018",
              shadowOffset: { width: 0, height: 12 },
              shadowOpacity: 0.22,
              shadowRadius: 24,
              elevation: 14,
            }}
          >
            {/* Header */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: "#ffdad6",
                    borderWidth: 1,
                    borderColor: "#ffdad6",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AlertTriangle size={19} color="#ba1a1a" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, fontWeight: "800", color: "#002018" }}>
                    Cancel Visit
                  </Text>
                  <Text style={{ fontSize: 11.5, color: "#404945", marginTop: 1 }}>
                    Customer will be notified immediately.
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setCancelOpen(false)}
                hitSlop={8}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 999,
                  backgroundColor: "#f4f4f2",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={16} color="#404945" />
              </Pressable>
            </View>

            {/* Quick Reason Chips */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {[
                "Traffic / Vehicle issue",
                "Customer unreachable",
                "Personal emergency",
                "Wrong address",
              ].map((chip) => {
                const selected = cancelReason === chip;
                return (
                  <Pressable
                    key={chip}
                    onPress={() => {
                      setCancelReason(chip);
                      setCancelError(null);
                    }}
                    style={{
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: selected ? "#00372c" : "#c0c8c4",
                      backgroundColor: selected ? "#bbeddc" : "#f9f9f7",
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: selected ? "700" : "600",
                        color: selected ? "#00372c" : "#404945",
                      }}
                    >
                      {chip}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Reason Input */}
            <View style={{ gap: 6 }}>
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: "700",
                  color: "#002018",
                  marginLeft: 2,
                }}
              >
                Reason for cancellation
              </Text>
              <TextInput
                placeholder="Explain why you need to cancel..."
                placeholderTextColor="#707975"
                value={cancelReason}
                onChangeText={(val) => {
                  setCancelReason(val);
                  if (cancelError) setCancelError(null);
                }}
                multiline
                style={{
                  minHeight: 74,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  backgroundColor: "#f9f9f7",
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  fontSize: 13,
                  color: "#1a1c1b",
                  textAlignVertical: "top",
                }}
              />
            </View>

            {cancelError ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: "#ffdad6",
                  backgroundColor: "#ffdad6",
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                }}
              >
                <AlertTriangle size={14} color="#ba1a1a" />
                <Text style={{ flex: 1, fontSize: 11.5, fontWeight: "600", color: "#ba1a1a" }}>
                  {cancelError}
                </Text>
              </View>
            ) : null}

            {/* Pill Actions */}
            <View style={{ flexDirection: "row", gap: 10, paddingTop: 2 }}>
              <Pressable
                onPress={() => setCancelOpen(false)}
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "#c0c8c4",
                  backgroundColor: "#FFFFFF",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#002018" }}>
                  Keep Visit
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void handleConfirmCancel()}
                disabled={cancelling}
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: 999,
                  backgroundColor: "#ba1a1a",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: cancelling ? 0.7 : 1,
                  shadowColor: "#ba1a1a",
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.22,
                  shadowRadius: 8,
                  elevation: 4,
                }}
              >
                {cancelling ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={{ fontSize: 13.5, fontWeight: "700", color: "#FFFFFF" }}>
                    Confirm Cancel
                  </Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

