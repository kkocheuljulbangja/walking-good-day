import { useEffect, useState } from 'react'
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

export type MapCoord = { latitude: number; longitude: number }

type LocationPickerMapProps = {
  position: MapCoord
  label: string
  zoom?: number
  editing: boolean
  applying: boolean
  onStartEdit: () => void
  onCancelEdit: () => void
  onApplyPosition: (position: MapCoord) => void
  onClose: () => void
}

function MapViewportSync({ position, zoom, editing }: { position: MapCoord; zoom: number; editing: boolean }) {
  const map = useMap()
  useEffect(() => {
    if (editing) return
    map.setView([position.latitude, position.longitude], zoom, { animate: true })
  }, [map, position.latitude, position.longitude, zoom, editing])
  return null
}

function MapEditController({ editing, onChangeDraft }: { editing: boolean; onChangeDraft: (coord: MapCoord) => void }) {
  const map = useMapEvents({
    moveend() {
      if (!editing) return
      const center = map.getCenter()
      onChangeDraft({ latitude: center.lat, longitude: center.lng })
    },
    click(event) {
      if (!editing) return
      map.panTo(event.latlng, { animate: true })
      onChangeDraft({ latitude: event.latlng.lat, longitude: event.latlng.lng })
    },
  })
  return null
}

export default function LocationPickerMap({
  position,
  label,
  zoom = 15,
  editing,
  applying,
  onStartEdit,
  onCancelEdit,
  onApplyPosition,
  onClose,
}: LocationPickerMapProps) {
  const [draft, setDraft] = useState<MapCoord>(position)

  useEffect(() => {
    setDraft(position)
  }, [position.latitude, position.longitude, editing])

  return (
    <div className={`location-map-card ${editing ? 'editing' : ''}`} aria-label="선택 위치 지도">
      <div className="location-map-head">
        <div>
          <p className="eyebrow">{editing ? '위치 보정 중' : '확인된 위치 지도'}</p>
          <h3>{label || '선택한 위치'}</h3>
        </div>
        <div className="location-map-actions">
          {!editing && (
            <button type="button" className="location-edit-button" onClick={onStartEdit}>
              ✎ 위치 수정
            </button>
          )}
          <button type="button" className="location-close-button" onClick={onClose}>
            접기
          </button>
        </div>
      </div>

      <div className="location-map-stage">
        <MapContainer
          center={[position.latitude, position.longitude]}
          zoom={zoom}
          className="location-picker-map"
          scrollWheelZoom={true}
        >
          <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://tiles.osm.kr/hot/{z}/{x}/{y}.png" />
          <MapViewportSync position={position} zoom={zoom} editing={editing} />
          <MapEditController editing={editing} onChangeDraft={setDraft} />
          {!editing && (
            <>
              <CircleMarker
                center={[position.latitude, position.longitude]}
                radius={22}
                pathOptions={{ color: '#55734b', fillColor: '#55734b', fillOpacity: 0.16, weight: 1 }}
              />
              <CircleMarker
                center={[position.latitude, position.longitude]}
                radius={8}
                pathOptions={{ color: '#fffdf8', fillColor: '#55734b', fillOpacity: 1, weight: 3 }}
              />
            </>
          )}
        </MapContainer>

        {editing && (
          <div className="map-center-pin" aria-hidden="true">
            <span>📍</span>
            <i></i>
          </div>
        )}
      </div>

      {editing ? (
        <div className="location-edit-bar">
          <p className="map-note">
            지도를 밀거나 원하는 위치를 콕 눌러 핀을 맞춘 뒤 <b>적용</b>을 눌러 주세요.
          </p>
          <div className="location-edit-buttons">
            <button type="button" className="cancel-edit-button" onClick={onCancelEdit} disabled={applying}>
              취소
            </button>
            <button
              type="button"
              className="apply-edit-button"
              onClick={() => onApplyPosition(draft)}
              disabled={applying}
            >
              {applying ? '위치 확인 중…' : '이 위치로 적용'}
            </button>
          </div>
        </div>
      ) : (
        <p className="map-note">
          위치가 실제와 다르면 <b>위치 수정</b>을 눌러 내 위치를 정확하게 보정할 수 있어요.
        </p>
      )}
    </div>
  )
}
