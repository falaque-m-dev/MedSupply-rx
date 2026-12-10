import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPinUrl,
  cardinalDirection,
  computeRoadDistanceAndDrive,
  resolveGoogleEndpoint,
} from './distance';
import {
  ComputedRoute,
  CorridorDef,
  getCorridorDef as lookupCorridorDef,
  RoadDirectionStep,
  RouteWaypoint,
} from './hyderabadData';

interface OsrmStep {
  distance: number;
  duration: number;
  name?: string;
  ref?: string;
  maneuver?: {
    type?: string;
    modifier?: string;
  };
}

interface OsrmResponse {
  code?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: {
      coordinates: Array<[number, number]>;
    };
    legs?: Array<{
      summary?: string;
      steps?: OsrmStep[];
    }>;
  }>;
}

function corridorBetween(a: RouteWaypoint, b: RouteWaypoint): CorridorDef {
  return (
    lookupCorridorDef(a.zone, b.zone) ?? {
      viaLabel: `Main road via ${b.zone}`,
      primaryArterial: `${b.zone} main road`,
      connectorRoad: `${b.label} access road`,
      junctionName: `${b.zone} junction`,
      junctionLat: (a.lat + b.lat) / 2,
      junctionLng: (a.lng + b.lng) / 2,
    }
  );
}

export function computeRoute(params: {
  mode: 'directions' | 'transfer';
  title: string;
  subtitle: string;
  origin: RouteWaypoint;
  destination: RouteWaypoint;
  intermediateStops?: RouteWaypoint[];
  proposalId?: string;
}): ComputedRoute {
  const {
    mode,
    title,
    subtitle,
    origin,
    destination,
    intermediateStops = [],
    proposalId,
  } = params;

  const stops = [origin, ...intermediateStops, destination];
  const polyline: Array<[number, number]> = [];
  let totalDistanceKm = 0;
  let totalMinutes = 0;

  const firstCorridor = corridorBetween(origin, stops[1]);

  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    const corridor = corridorBetween(a, b);
    const seg = computeRoadDistanceAndDrive(a.lat, a.lng, b.lat, b.lng);
    totalDistanceKm += seg.distanceKm;
    totalMinutes += seg.driveMinutes;

    if (i === 0) polyline.push([a.lat, a.lng]);
    if (seg.distanceKm > 1.2) {
      const midLat = Number(((a.lat + b.lat + corridor.junctionLat * 2) / 4).toFixed(5));
      const midLng = Number(((a.lng + b.lng + corridor.junctionLng * 2) / 4).toFixed(5));
      polyline.push([midLat, midLng]);
    }
    polyline.push([b.lat, b.lng]);
  }

  const distanceKm = Number(totalDistanceKm.toFixed(1));
  const driveMinutes = Math.max(4, totalMinutes - Math.max(0, stops.length - 2) * 2);

  const steps: RoadDirectionStep[] = [];

  if (intermediateStops.length > 0) {
    const hop1Corridor = corridorBetween(origin, intermediateStops[0]);
    const [first] = intermediateStops;
    const hop1Dist = computeRoadDistanceAndDrive(origin.lat, origin.lng, first.lat, first.lng).distanceKm;
    const hop2Corridor = corridorBetween(intermediateStops[intermediateStops.length - 1], destination);
    const hop2Dist = Number(Math.max(0.5, distanceKm - hop1Dist).toFixed(1));

    steps.push({
      instruction: `Dispatch from ${origin.label} ${cardinalDirection(origin.lat, origin.lng, intermediateStops[0].lat, intermediateStops[0].lng)} via ${hop1Corridor.primaryArterial}`,
      roadName: hop1Corridor.primaryArterial,
      distanceKm: Number((hop1Dist * 0.6).toFixed(1)),
    });
    steps.push({
      instruction: `Cross ${hop1Corridor.junctionName} toward ${intermediateStops[0].label} cold-chain relay`,
      roadName: hop1Corridor.connectorRoad,
      distanceKm: Number((hop1Dist * 0.4).toFixed(1)),
    });
    steps.push({
      instruction: `Continue via ${hop2Corridor.primaryArterial} past ${hop2Corridor.junctionName}`,
      roadName: hop2Corridor.primaryArterial,
      distanceKm: Number((hop2Dist * 0.65).toFixed(1)),
    });
    steps.push({
      instruction: `Turn onto ${hop2Corridor.connectorRoad} and arrive at ${destination.label} Pharmacy Gate`,
      roadName: destination.label,
      distanceKm: Number((hop2Dist * 0.35).toFixed(1)),
    });
  } else {
    const dir = cardinalDirection(origin.lat, origin.lng, destination.lat, destination.lng);
    const d1 = Number(Math.max(0.2, distanceKm * 0.28).toFixed(1));
    const d2 = Number(Math.max(0.3, distanceKm * 0.44).toFixed(1));
    const d3 = Number(Math.max(0.2, distanceKm - d1 - d2).toFixed(1));

    steps.push({
      instruction: `Head ${dir} from ${origin.label} onto ${firstCorridor.primaryArterial}`,
      roadName: firstCorridor.primaryArterial,
      distanceKm: d1,
    });
    steps.push({
      instruction: `Continue past ${firstCorridor.junctionName} and take ${firstCorridor.connectorRoad}`,
      roadName: firstCorridor.connectorRoad,
      distanceKm: d2,
    });
    steps.push({
      instruction: `Approach ${destination.label} (${destination.zone.split(' & ')[0]}) emergency/pharmacy gate`,
      roadName: destination.label,
      distanceKm: d3,
    });
  }

  return {
    mode,
    title,
    subtitle,
    origin,
    destination,
    resolvedOriginAddress: resolveGoogleEndpoint(origin),
    resolvedDestinationAddress: resolveGoogleEndpoint(destination),
    intermediateStops,
    viaLabel: firstCorridor.viaLabel,
    distanceKm,
    driveMinutes,
    steps,
    polyline,
    googleMapsUrl: buildGoogleMapsDirectionsUrl(origin, destination),
    googleMapsPinUrl: buildGoogleMapsPinUrl(destination),
    isLiveRoadRoute: false,
    proposalId,
  };
}

function formatOsrmInstruction(
  step: OsrmStep,
  originLabel: string,
  destLabel: string
): string | null {
  const type = step.maneuver?.type ?? '';
  const modifier = step.maneuver?.modifier ?? '';
  const rawName = (step.name ?? '').trim();
  const rawRef = (step.ref ?? '').trim();
  const road =
    rawName && rawRef && !rawName.includes(rawRef)
      ? `${rawName} (${rawRef})`
      : rawName || rawRef || 'local road';

  if (type === 'depart') {
    return `Depart ${originLabel} onto ${road}`;
  }
  if (type === 'arrive') {
    return `Arrive at ${destLabel} hospital entrance`;
  }
  if (type === 'roundabout' || type === 'rotary' || type === 'exit roundabout') {
    return `Take exit from circle onto ${road}`;
  }
  if (type === 'fork' || type === 'off ramp' || type === 'on ramp') {
    const dir = modifier ? modifier.replace('_', ' ') : 'right';
    return `Keep ${dir} onto ${road}`;
  }
  if (type === 'new name' || type === 'continue') {
    return `Continue onto ${road}`;
  }
  const turnDir = modifier ? modifier.replace('_', ' ') : 'ahead';
  return `Turn ${turnDir} onto ${road}`;
}

export async function fetchOsrmRoute(
  baseRoute: ComputedRoute
): Promise<ComputedRoute> {
  const waypoints = [
    baseRoute.origin,
    ...(baseRoute.intermediateStops ?? []),
    baseRoute.destination,
  ];
  const coordStr = waypoints.map((w) => `${w.lng.toFixed(6)},${w.lat.toFixed(6)}`).join(';');

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 3200);

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return baseRoute;

    const data = (await res.json()) as OsrmResponse;
    const osrmRoute = data.routes?.[0];
    if (!osrmRoute || !osrmRoute.geometry?.coordinates?.length) {
      return baseRoute;
    }

    const polyline: Array<[number, number]> = osrmRoute.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng]
    );
    const distanceKm = Math.max(0.2, Number((osrmRoute.distance / 1000).toFixed(1)));
    const driveMinutes = Math.max(3, Math.round((osrmRoute.duration / 60) * 1.35 + 2));

    const allSteps = (osrmRoute.legs ?? []).flatMap((leg) => leg.steps ?? []);
    const significant = allSteps.filter((s, idx) => {
      const t = s.maneuver?.type;
      if (t === 'depart' || t === 'arrive') return true;
      if (idx === allSteps.length - 1) return true;
      return s.distance >= 90 && Boolean((s.name ?? '').trim() || (s.ref ?? '').trim());
    });

    let picked: OsrmStep[] = significant;
    if (significant.length > 4) {
      const middle = significant
        .slice(1, -1)
        .sort((a, b) => b.distance - a.distance)
        .slice(0, 2);
      const middleSet = new Set(middle);
      picked = significant.filter(
        (s, idx) => idx === 0 || idx === significant.length - 1 || middleSet.has(s)
      );
    }

    const mappedSteps: RoadDirectionStep[] = [];
    for (const s of picked) {
      const instr = formatOsrmInstruction(
        s,
        baseRoute.origin.label,
        baseRoute.destination.label
      );
      if (!instr) continue;

      if (mappedSteps.length > 0 && mappedSteps[mappedSteps.length - 1].instruction === instr) {
        mappedSteps[mappedSteps.length - 1].distanceKm = Number(
          (mappedSteps[mappedSteps.length - 1].distanceKm + s.distance / 1000).toFixed(1)
        );
        continue;
      }
      mappedSteps.push({
        instruction: instr,
        roadName: (s.name || s.ref || 'Hyderabad Arterial').trim(),
        distanceKm: Number(Math.max(0.1, s.distance / 1000).toFixed(1)),
      });
    }

    const summary = osrmRoute.legs
      ?.map((l) => l.summary?.trim())
      .filter(Boolean)
      .join(' → ');

    return {
      ...baseRoute,
      viaLabel: summary || baseRoute.viaLabel,
      distanceKm,
      driveMinutes,
      steps: mappedSteps.length >= 2 ? mappedSteps.slice(0, 4) : baseRoute.steps,
      polyline,
      isLiveRoadRoute: true,
    };
  } catch {
    return baseRoute;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
