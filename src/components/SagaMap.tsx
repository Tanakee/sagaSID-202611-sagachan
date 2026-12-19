import { Camera, GeoJSONSource, Layer, Map, Marker, type StyleSpecification } from '@maplibre/maplibre-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import MAP_STYLE from '../data/map-style.json';
import { SPOTS } from '../data/spots';
import { FUKUOKA, SAGA } from '../geo/judge';
import type { LngLat } from '../geo/types';
import { warp } from '../location/shifter';
import { activeInvite } from '../logic/engine';
import { useSagaStore } from '../store/useSagaStore';
import { C, MOOD_META } from '../theme';

const SAGA_CENTER: LngLat = [130.15, 33.25];

const spotsGeo: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: SPOTS.map((s) => ({
    type: 'Feature',
    properties: { id: s.id, name: s.name },
    geometry: { type: 'Point', coordinates: s.lngLat },
  })),
};

export function SagaMap() {
  const position = useSagaStore((s) => s.position);
  const mood = useSagaStore((s) => s.mood);
  const debugEnabled = useSagaStore((s) => s.debugEnabled);
  const checkins = useSagaStore((s) => s.checkins);
  const invite = useSagaStore((s) => s.invite);
  const invitedId = activeInvite(invite)?.spotId ?? null;

  const visited = useMemo(() => new Set(checkins.map((c) => c.spotId)), [checkins]);
  const spotsWithVisited = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      ...spotsGeo,
      features: spotsGeo.features.map((f) => ({
        ...f,
        properties: {
          ...f.properties,
          visited: visited.has(String(f.properties?.id)),
          invited: f.properties?.id === invitedId,
        },
      })),
    }),
    [visited, invitedId],
  );

  const color = MOOD_META[mood].color;
  const gekido = mood === 'gekido';

  return (
    <Map
      style={StyleSheet.absoluteFill}
      mapStyle={MAP_STYLE as unknown as StyleSpecification}
      attribution
      attributionPosition={{ bottom: 8, right: 8 }}
      logo={false}
      compass={false}
      onPress={(e) => {
        if (debugEnabled) warp(e.nativeEvent.lngLat);
      }}
    >
      <Camera
        initialViewState={{ center: SAGA_CENTER, zoom: 8.2 }}
        {...(position ? { center: position, zoom: 10, duration: 250 } : {})}
      />

      <GeoJSONSource id="fukuoka" data={FUKUOKA}>
        <Layer
          type="fill"
          id="fukuoka-fill"
          paint={{ 'fill-color': C.red, 'fill-opacity': gekido ? 0.28 : 0.1 }}
        />
        <Layer
          type="line"
          id="fukuoka-line"
          paint={{ 'line-color': C.red, 'line-width': 2, 'line-opacity': 0.8, 'line-dasharray': [2, 2] }}
        />
      </GeoJSONSource>

      <GeoJSONSource id="saga" data={SAGA}>
        <Layer type="fill" id="saga-fill" paint={{ 'fill-color': C.pink, 'fill-opacity': 0.12 }} />
        {/* 県境：ぼかした太線（発光）＋くっきりした線の2枚重ね */}
        <Layer
          type="line"
          id="saga-line-glow"
          layout={{ 'line-join': 'round' }}
          paint={{ 'line-color': C.pink, 'line-width': 12, 'line-blur': 8, 'line-opacity': 0.55 }}
        />
        <Layer
          type="line"
          id="saga-line"
          layout={{ 'line-join': 'round' }}
          paint={{ 'line-color': C.pink, 'line-width': 3.5 }}
        />
      </GeoJSONSource>

      <GeoJSONSource id="spots" data={spotsWithVisited}>
        <Layer
          type="circle"
          id="spots-circle"
          paint={{
            // 引き留めで誘われている場所は大きく光らせる
            'circle-radius': ['case', ['get', 'invited'], 12, 7],
            'circle-color': ['case', ['get', 'visited'], C.pink, C.bg],
            'circle-stroke-color': ['case', ['get', 'invited'], '#ffffff', C.pink],
            'circle-stroke-width': ['case', ['get', 'invited'], 4, 2],
          }}
        />
        <Layer
          type="symbol"
          id="spots-label"
          layout={{
            'text-field': ['get', 'name'],
            'text-font': ['Noto Sans Regular'],
            'text-size': 11,
            'text-offset': [0, 1.3],
            'text-anchor': 'top',
          }}
          paint={{ 'text-color': C.pinkSoft, 'text-halo-color': '#000', 'text-halo-width': 1.2 }}
        />
      </GeoJSONSource>

      {position && (
        <Marker id="me" lngLat={position}>
          <View style={[styles.me, { borderColor: color, shadowColor: color }]}>
            <View style={[styles.meDot, { backgroundColor: color }]} />
          </View>
        </Marker>
      )}
    </Map>
  );
}

const styles = StyleSheet.create({
  me: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    shadowOpacity: 0.9,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  meDot: { width: 10, height: 10, borderRadius: 5 },
});
