import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import AppHeader from "../../components/AppHeader";
import {
  getCampusOverviewMap,
  getFloorMapFromLocation,
  getRoomMarker,
  isSameBuilding,
  isSameCampus,
  MapAsset,
} from "../../data/mapAssets";
import { getCampusRouteMarkers } from "../../data/campusRoutes";
import { getRouteEstimate, resolveRoom } from "../../services/api";
import { useColors } from "../../styles/colors";
import { radius } from "../../styles/radius";
import { RoomLocation, WalkEstimate } from "../../types/campus";
import { buildGoogleMapsUrl } from "../../utils/googleMaps";
import Svg, { Line } from "react-native-svg";
import { MarkerPoint } from "@/data/mapMarkers";

type Colors = ReturnType<typeof useColors>;
type Styles = ReturnType<typeof makeStyles>;

export default function MapScreen() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const params = useLocalSearchParams<{
    from?: string;
    to?: string;
  }>();

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    if (params.from) setFrom(String(params.from));
    if (params.to) setTo(String(params.to));
  }, [params.from, params.to]);

  const [fromLocation, setFromLocation] = useState<RoomLocation | null>(null);
  const [toLocation, setToLocation] = useState<RoomLocation | null>(null);
  const [route, setRoute] = useState<WalkEstimate | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [modalMap, setModalMap] = useState<MapAsset | null>(null);
  const [modalTitle, setModalTitle] = useState("");
  const [zoom, setZoom] = useState(1);

  const [googleMapsUrl, setGoogleMapsUrl] = useState<string | null>(null);

  async function handleFindRoute() {
    try {
      setLoading(true);
      setError("");

      const [fromResult, toResult, routeResult] = await Promise.all([
        resolveRoom(from),
        resolveRoom(to),
        getRouteEstimate(from, to),
      ]);

      setFromLocation(fromResult);
      setToLocation(toResult);
      setRoute(routeResult);

      const isCrossCampus =
        fromResult.recognized &&
        toResult.recognized &&
        fromResult.campusCode !== toResult.campusCode;

      if (isCrossCampus) {
        const url = await buildGoogleMapsUrl({
          fromLocation: fromResult,
          toLocation: toResult,
          useCurrentLocation: true,
        });
        setGoogleMapsUrl(url);
      } else {
        setGoogleMapsUrl(null);
      }

      if (!fromResult.recognized || !toResult.recognized) {
        setError("One or both room codes could not be recognized.");
      } else if (routeResult.totalMinutes === null) {
        setError(routeResult.note || "Could not estimate this route.");
      }
    } catch {
      setError("Could not load campus navigation.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    handleFindRoute();
  }, []);

  const sameCampus = isSameCampus(fromLocation, toLocation);
  const sameBuilding = isSameBuilding(fromLocation, toLocation);

  const needsGoogleMaps =
    !!fromLocation &&
    !!toLocation &&
    fromLocation.recognized &&
    toLocation.recognized &&
    !sameCampus;

  const fromMap = getFloorMapFromLocation(fromLocation);
  const toMap = getFloorMapFromLocation(toLocation);
  const campusOverviewMap = getCampusOverviewMap(toLocation || fromLocation);

  const fromMarker = getRoomMarker(fromLocation);
  const toMarker = getRoomMarker(toLocation);
  const campusRouteMarkers = getCampusRouteMarkers(fromLocation, toLocation);

  function openMap(map: MapAsset | null, title: string) {
    if (!map) return;
    setZoom(1);
    setModalMap(map);
    setModalTitle(title);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <AppHeader />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.title}>Campus Map</Text>

        <View style={styles.searchCard}>
          <RoomInput
            label="Current room"
            value={from}
            onChangeText={setFrom}
            icon="radio-button-on-outline"
            colors={colors}
            styles={styles}
          />

          <RoomInput
            label="Destination room"
            value={to}
            onChangeText={setTo}
            icon="location-outline"
            colors={colors}
            styles={styles}
          />

          <TouchableOpacity style={styles.button} onPress={handleFindRoute}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="navigate-outline" size={20} color="#FFFFFF" />
                <Text style={styles.buttonText}>Find route</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {route?.totalMinutes !== null && route && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Estimated walk</Text>
            <Text style={styles.summaryTime}>{route.totalMinutes} min</Text>
            <Text style={styles.summaryMeta}>
              {formatLevel(route.level)} · {route.horizontalMinutes} min
              corridor · {route.verticalMinutes} min floors
            </Text>
          </View>
        )}

        {needsGoogleMaps ? (
          <>
            {googleMapsUrl && (
              <View style={styles.stepCard}>
                <View style={styles.stepHeader}>
                  <Text style={styles.stepTitle}>1. Google Maps Route</Text>
                  <Text style={styles.badge}>Outdoor</Text>
                </View>

                <View style={styles.googleMapBox}>
                  <WebView
                    originWhitelist={["*"]}
                    javaScriptEnabled
                    scrollEnabled={false}
                    source={{
                      html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta name="viewport"
              content="width=device-width, initial-scale=1.0" />
        <style>
          html,body{
            margin:0;
            padding:0;
            height:100%;
          }

          iframe{
            border:0;
            width:100%;
            height:100%;
          }
        </style>
      </head>
      <body>
        <iframe
          src="${googleMapsUrl}"
          allowfullscreen>
        </iframe>
      </body>
      </html>
    `,
                    }}
                  />
                </View>

                <Text style={styles.stepText}>
                  Use this walking route to reach the destination campus, then
                  follow the indoor floor map below.
                </Text>
              </View>
            )}

            <MapStep
              number="2"
              title={`Floor map · ${toLocation?.rawCode || to}`}
              badge="Indoor"
              map={toMap}
              onOpen={() => openMap(toMap, `${toLocation?.rawCode || to}`)}
              goalMarker={toMarker}
              goalLabel={toLocation?.rawCode || to}
              description={
                toMap
                  ? `After arriving at ${toLocation?.campusName}, find room ${toLocation?.rawCode || to} on this floor map.`
                  : `Missing map for building ${toLocation?.building || "-"} floor ${toLocation?.floor ?? "-"}.`
              }
              colors={colors}
              styles={styles}
            />
          </>
        ) : (
          <>
            {sameCampus && !sameBuilding && (
              <CampusOverviewStep
                number="1"
                title="Campus overview"
                image={campusOverviewMap}
                routeMarkers={campusRouteMarkers}
                description={`Move from building ${fromLocation?.building || "-"} to building ${toLocation?.building || "-"} inside ${toLocation?.campusName || "campus"}.`}
                colors={colors}
                styles={styles}
              />
            )}

            <MapStep
              number={sameCampus && !sameBuilding ? "2" : "1"}
              title={`Floor map · ${toLocation?.rawCode || to}`}
              badge="Indoor"
              map={sameBuilding ? toMap || fromMap : toMap}
              onOpen={() =>
                openMap(
                  sameBuilding ? toMap || fromMap : toMap,
                  `${toLocation?.rawCode || to}`
                )
              }
              startMarker={sameBuilding ? fromMarker : undefined}
              goalMarker={toMarker}
              startLabel={fromLocation?.rawCode || from}
              goalLabel={toLocation?.rawCode || to}
              description={
                sameBuilding
                  ? `Walk inside the same building to room ${toLocation?.rawCode || to}.`
                  : toMap
                    ? `Find room ${toLocation?.rawCode || to} on this floor map.`
                    : `Missing map for building ${toLocation?.building || "-"} floor ${toLocation?.floor ?? "-"}.`
              }
              colors={colors}
              styles={styles}
            />
          </>
        )}

        {fromLocation && toLocation && (
          <>
            <Text style={styles.sectionTitle}>Route details</Text>
            <LocationCard title="Origin" location={fromLocation} styles={styles} />
            <LocationCard title="Destination" location={toLocation} styles={styles} />
          </>
        )}
      </ScrollView>

      <MapModal
        title={modalTitle}
        map={modalMap}
        zoom={zoom}
        setZoom={setZoom}
        onClose={() => setModalMap(null)}
        styles={styles}
      />
    </SafeAreaView>
  );
}

function CampusOverviewStep({
  number,
  title,
  image,
  routeMarkers,
  description,
  colors,
  styles,
}: {
  number: string;
  title: string;
  image: any;
  routeMarkers: { start: MarkerPoint; goal: MarkerPoint } | null;
  description: string;
  colors: Colors;
  styles: Styles;
}) {
  return (
    <View style={styles.stepCard}>
      <View style={styles.stepHeader}>
        <Text style={styles.stepTitle}>
          {number}. {title}
        </Text>
        <Text style={styles.badge}>Campus</Text>
      </View>

      <View style={styles.mapBox}>
        <Image source={image} style={styles.mapImage} resizeMode="contain" />

        {routeMarkers && (
          <>
            <DynamicRoute
              start={routeMarkers.start}
              goal={routeMarkers.goal}
              colors={colors}
            />

            <OverviewPin
              marker={routeMarkers.start}
              label="S"
              type="start"
              colors={colors}
              styles={styles}
            />

            <OverviewPin
              marker={routeMarkers.goal}
              label="G"
              type="goal"
              colors={colors}
              styles={styles}
            />
          </>
        )}
      </View>

      <Text style={styles.stepText}>{description}</Text>
    </View>
  );
}

function MapStep({
  number,
  title,
  badge,
  map,
  onOpen,
  startMarker,
  goalMarker,
  startLabel,
  goalLabel,
  description,
  colors,
  styles,
}: {
  number: string;
  title: string;
  badge: string;
  map: MapAsset | null;
  onOpen: () => void;
  startMarker?: MarkerPoint | null;
  goalMarker?: MarkerPoint | null;
  startLabel?: string;
  goalLabel?: string;
  description: string;
  colors: Colors;
  styles: Styles;
}) {
  return (
    <View style={styles.stepCard}>
      <View style={styles.stepHeader}>
        <Text style={styles.stepTitle}>
          {number}. {title}
        </Text>
        <Text style={styles.badge}>{badge}</Text>
      </View>

      {map ? (
        <TouchableOpacity activeOpacity={0.9} onPress={onOpen}>
          <FloorSvgBody
            map={map}
            startMarker={startMarker}
            goalMarker={goalMarker}
            startLabel={startLabel}
            goalLabel={goalLabel}
            colors={colors}
            styles={styles}
          />
        </TouchableOpacity>
      ) : (
        <View style={styles.emptyCard}>
          <Ionicons name="map-outline" size={32} color={colors.softMuted} />
          <Text style={styles.emptyTitle}>No floor map found</Text>
          <Text style={styles.emptyText}>This floor map is not added yet.</Text>
        </View>
      )}

      <Text style={styles.stepText}>{description}</Text>
    </View>
  );
}

function FloorSvgBody({
  map,
  startMarker,
  goalMarker,
  startLabel,
  goalLabel,
  colors,
  styles,
}: {
  map: MapAsset;
  startMarker?: MarkerPoint | null;
  goalMarker?: MarkerPoint | null;
  startLabel?: string;
  goalLabel?: string;
  colors: Colors;
  styles: Styles;
}) {
  const [boxWidth, setBoxWidth] = useState(0);

  const SvgMap = map.component;
  const renderedHeight = boxWidth > 0 ? boxWidth / map.aspectRatio : 0;

  return (
    <View
      style={styles.svgBox}
      onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}
    >
      {boxWidth > 0 && (
        <View style={{ width: boxWidth, height: renderedHeight }}>
          <SvgMap width={boxWidth} height={renderedHeight} />

          {startMarker && (
            <Pin
              marker={startMarker}
              label={startLabel || "START"}
              type="start"
              colors={colors}
              styles={styles}
            />
          )}

          {startMarker && goalMarker && (
            <DynamicRoute start={startMarker} goal={goalMarker} colors={colors} />
          )}

          {goalMarker && (
            <Pin
              marker={goalMarker}
              label={goalLabel || "GOAL"}
              type="goal"
              colors={colors}
              styles={styles}
            />
          )}
        </View>
      )}
    </View>
  );
}

function Pin({
  marker,
  label,
  type,
  colors,
  styles,
}: {
  marker: MarkerPoint;
  label: string;
  type: "start" | "goal";
  colors: Colors;
  styles: Styles;
}) {
  const bg = type === "start" ? "#EF4444" : colors.blue;
  const letter = type === "start" ? "S" : "G";

  return (
    <>
      <View
        style={[
          styles.pin,
          {
            left: `${marker.x}%`,
            top: `${marker.y}%`,
            backgroundColor: bg,
          },
        ]}
      >
        <Text style={styles.pinText}>{letter}</Text>
      </View>

      <View
        style={[
          styles.pinLabel,
          {
            left: `${marker.x}%`,
            top: `${marker.y + 8}%`,
          },
        ]}
      >
        <Text style={styles.pinLabelText}>{label}</Text>
      </View>
    </>
  );
}

function OverviewPin({
  marker,
  label,
  type,
  colors,
  styles,
}: {
  marker: MarkerPoint;
  label: string;
  type: "start" | "goal";
  colors: Colors;
  styles: Styles;
}) {
  return (
    <View
      style={[
        styles.overviewMarker,
        {
          left: `${marker.x}%`,
          top: `${marker.y}%`,
          backgroundColor: type === "start" ? "#EF4444" : colors.blue,
        },
      ]}
    >
      <Text style={styles.overviewMarkerText}>{label}</Text>
    </View>
  );
}

function DynamicRoute({
  start,
  goal,
  colors,
}: {
  start: MarkerPoint;
  goal: MarkerPoint;
  colors: Colors;
}) {
  return (
    <Svg
      style={StyleSheet.absoluteFillObject}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      pointerEvents="none"
    >
      <Line
        x1={start.x}
        y1={start.y}
        x2={goal.x}
        y2={goal.y}
        stroke={colors.blue}
        strokeWidth={1.2}
        strokeDasharray="3 3"
      />
    </Svg>
  );
}

function MapModal({
  title,
  map,
  zoom,
  setZoom,
  onClose,
  styles,
}: {
  title: string;
  map: MapAsset | null;
  zoom: number;
  setZoom: (v: number) => void;
  onClose: () => void;
  styles: Styles;
}) {
  const [boxWidth, setBoxWidth] = useState(0);

  if (!map) return null;

  const SvgMap = map.component;
  const renderedHeight = boxWidth > 0 ? boxWidth / map.aspectRatio : 0;

  return (
    <Modal visible transparent animationType="slide">
      <View style={styles.modalScreen}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{title}</Text>

          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={28} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.zoomControls}>
          <TouchableOpacity
            style={styles.zoomButton}
            onPress={() => setZoom(Math.max(1, zoom - 0.25))}
          >
            <Text style={styles.zoomText}>−</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.zoomButton}
            onPress={() => setZoom(Math.min(3, zoom + 0.25))}
          >
            <Text style={styles.zoomText}>+</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          maximumZoomScale={3}
          minimumZoomScale={1}
          contentContainerStyle={styles.modalScrollContent}
        >
          <View
            style={[styles.modalMapWrap, { width: 360 * zoom }]}
            onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}
          >
            {boxWidth > 0 && (
              <View style={{ width: boxWidth, height: renderedHeight }}>
                <SvgMap width={boxWidth} height={renderedHeight} />
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function RoomInput({
  label,
  value,
  onChangeText,
  icon,
  colors,
  styles,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  icon: keyof typeof Ionicons.glyphMap;
  colors: Colors;
  styles: Styles;
}) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>

      <View style={styles.inputBox}>
        <Ionicons name={icon} size={20} color={colors.blue} />

        <TextInput
          value={value}
          onChangeText={onChangeText}
          autoCapitalize="characters"
          placeholder="MH202"
          placeholderTextColor={colors.softMuted}
          style={styles.input}
        />
      </View>
    </View>
  );
}

function LocationCard({
  title,
  location,
  styles,
}: {
  title: string;
  location: RoomLocation;
  styles: Styles;
}) {
  return (
    <View style={styles.locationCard}>
      <Text style={styles.locationTitle}>{title}</Text>
      <Text style={styles.locationCode}>{location.rawCode}</Text>
      <Text style={styles.locationMeta}>
        {location.campusName} · Building {location.building || "-"} · Floor{" "}
        {location.floor ?? "-"}
      </Text>
    </View>
  );
}

function formatLevel(level: string) {
  return level
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function makeStyles(colors: Colors) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
      paddingHorizontal: 18,
    },
    content: {
      paddingBottom: 130,
    },
    title: {
      fontSize: 32,
      fontWeight: "900",
      color: colors.text,
      marginTop: 18,
      marginBottom: 16,
    },
    searchCard: {
      backgroundColor: colors.card,
      borderRadius: radius.xl,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    inputGroup: {
      marginBottom: 14,
    },
    inputLabel: {
      fontSize: 12,
      fontWeight: "900",
      color: colors.muted,
      textTransform: "uppercase",
      marginBottom: 8,
    },
    inputBox: {
      height: 52,
      borderRadius: radius.lg,
      backgroundColor: colors.bg,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 14,
      gap: 10,
    },
    input: {
      flex: 1,
      fontSize: 17,
      fontWeight: "800",
      color: colors.text,
    },
    button: {
      height: 52,
      backgroundColor: colors.primary,
      borderRadius: radius.lg,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
    },
    buttonText: {
      color: "#FFFFFF",
      fontWeight: "900",
      fontSize: 16,
    },
    error: {
      color: colors.red,
      fontWeight: "800",
      marginTop: 12,
    },
    summaryCard: {
      backgroundColor: colors.primary,
      borderRadius: radius.xl,
      padding: 18,
      marginTop: 16,
    },
    summaryLabel: {
      color: "#CBD5E1",
      fontWeight: "800",
    },
    summaryTime: {
      color: "#FFFFFF",
      fontSize: 36,
      fontWeight: "900",
    },
    summaryMeta: {
      color: "#CBD5E1",
      fontWeight: "700",
      marginTop: 6,
    },
    stepCard: {
      backgroundColor: colors.card,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      marginTop: 18,
    },
    stepHeader: {
      padding: 16,
      flexDirection: "row",
      justifyContent: "space-between",
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    stepTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "900",
      flex: 1,
    },
    badge: {
      backgroundColor: "#DBEAFE",
      color: colors.blue,
      fontSize: 12,
      fontWeight: "900",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: radius.full,
      overflow: "hidden",
    },
    mapBox: {
      height: 300,
      backgroundColor: colors.bg,
      position: "relative",
    },
    mapImage: {
      width: "100%",
      height: "100%",
    },
    overviewMarker: {
      position: "absolute",
      width: 30,
      height: 30,
      marginLeft: -15,
      marginTop: -15,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 3,
      borderColor: "#FFFFFF",
      zIndex: 10,
    },
    overviewMarkerText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "900",
    },
    dynamicOverviewRoute: {
      position: "absolute",
      borderTopWidth: 3,
      borderStyle: "dashed",
      borderColor: colors.blue,
      zIndex: 5,
    },
    svgBox: {
      width: "100%",
      backgroundColor: colors.bg,
      overflow: "hidden",
    },
    pin: {
      position: "absolute",
      width: 42,
      height: 42,
      marginLeft: -21,
      marginTop: -21,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 4,
      borderColor: "#FFFFFF",
      zIndex: 10,
    },
    pinText: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "900",
    },
    pinLabel: {
      position: "absolute",
      marginLeft: -42,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      zIndex: 11,
    },
    pinLabelText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "900",
    },
    emptyCard: {
      height: 260,
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "900",
      marginTop: 10,
    },
    emptyText: {
      color: colors.muted,
      textAlign: "center",
      marginTop: 6,
    },
    stepText: {
      color: colors.muted,
      fontSize: 15,
      lineHeight: 22,
      padding: 16,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 20,
      fontWeight: "900",
      marginTop: 24,
      marginBottom: 12,
    },
    locationCard: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 12,
    },
    locationTitle: {
      color: colors.muted,
      fontSize: 12,
      fontWeight: "900",
      textTransform: "uppercase",
    },
    locationCode: {
      color: colors.text,
      fontSize: 22,
      fontWeight: "900",
      marginTop: 8,
    },
    locationMeta: {
      color: colors.muted,
      marginTop: 4,
      fontWeight: "700",
    },
    modalScreen: {
      flex: 1,
      backgroundColor: "#020617",
    },
    modalHeader: {
      paddingTop: 60,
      paddingHorizontal: 18,
      paddingBottom: 16,
      flexDirection: "row",
      justifyContent: "space-between",
    },
    modalTitle: {
      color: "#FFFFFF",
      fontSize: 20,
      fontWeight: "900",
    },
    zoomControls: {
      flexDirection: "row",
      gap: 12,
      paddingHorizontal: 18,
      marginBottom: 10,
    },
    zoomButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: "#FFFFFF",
      alignItems: "center",
      justifyContent: "center",
    },
    zoomText: {
      color: colors.text,
      fontSize: 24,
      fontWeight: "900",
    },
    modalScrollContent: {
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
    },
    modalMapWrap: {
      backgroundColor: "#FFFFFF",
      borderRadius: 18,
      overflow: "hidden",
    },
    googleMapBox: {
      height: 360,
      backgroundColor: "#FFFFFF",
    },
  });
}