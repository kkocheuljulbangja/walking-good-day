import { useEffect } from 'react'
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

export type RoutePoint = { latitude: number; longitude: number; accuracy: number; recorded_at: string }

type WalkMapProps = {
  points: RoutePoint[]
  active: boolean
  title?: string
}

function MapFocus({ points }: { points: RoutePoint[] }) {
  const map = useMap()
  useEffect(() => {
    if (!points.length) return
    const positions = points.map(point => [point.latitude, point.longitude] as [number, number])
    if (positions.length === 1) map.setView(positions[0], 16, { animate: true })
    else map.fitBounds(positions, { padding: [32, 32], animate: true, maxZoom: 17 })
  }, [map, points])
  return null
}

export default function WalkMap({ points, active, title = '나의 산책 경로' }: WalkMapProps) {
  const center: [number, number] = points.length ? [points[points.length - 1].latitude, points[points.length - 1].longitude] : [37.5665, 126.978]
  const positions = points.map(point => [point.latitude, point.longitude] as [number, number])

  return <section className="route-map-panel" aria-label={title}>
    <div className="route-map-head"><div><p className="eyebrow">{active ? '실시간 GPS 기록' : '기록한 산책 경로'}</p><h3>{title}</h3></div><span className={active ? 'map-status active' : 'map-status'}>{active ? '● 기록 중' : `${points.length}개 지점`}</span></div>
    <MapContainer center={center} zoom={points.length ? 16 : 12} className="walk-map" scrollWheelZoom={false}>
      <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://tiles.osm.kr/hot/{z}/{x}/{y}.png" />
      <MapFocus points={points} />
      {positions.length > 1 && <Polyline positions={positions} pathOptions={{ color: '#55734b', weight: 5, opacity: .85, lineCap: 'round', lineJoin: 'round' }} />}
      {positions.map((position, index) => <CircleMarker key={`${position[0]}-${position[1]}-${index}`} center={position} radius={index === positions.length - 1 ? 7 : 4} pathOptions={{ color: '#fffdf8', fillColor: index === 0 ? '#df9e65' : '#55734b', fillOpacity: 1, weight: 2 }} />)}
    </MapContainer>
    <p className="map-note">{points.length ? '점들이 GPS로 기록된 위치예요. 선은 위치 지점을 순서대로 이은 이동 흔적입니다.' : '걷기를 시작하면 약 10초 간격으로 위치 점이 여기에 쌓여요.'}</p>
  </section>
}
