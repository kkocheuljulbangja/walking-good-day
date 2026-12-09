import { useEffect, useRef, useState } from 'react'
import { api } from './lib/api'
import WalkMap, { type RoutePoint } from './components/WalkMap'
import LocationPickerMap, { type MapCoord } from './components/LocationPickerMap'
import { CompassIcon, LeafIcon, LetterIcon, PinIcon, RouteIcon, SearchIcon } from './components/Icons'
import type { Trail, TrailResponse } from './data'
type Profile = { nickname: string; age_group: string; gender: string; body_type: string; weight_kg: number }
type Walk = { id?: number; route_name?: string; distance_m: number; steps: number; duration_sec: number; calories: number; route_points: RoutePoint[]; created_at?: string }
type Point = { latitude: number; longitude: number; accuracy: number }
type WeatherInfo = { ok: boolean; temperature: number | null; icon: string; label: string; advice: string }
type ForestTrailRow = { dullegilvia?: string; dullegilintro?: string; dullegildetailintro?: string; dullegildistance?: string; dullegiltime?: string; dullegilid?: string; dullegilgbn?: string; dullegilsections?: string; dullegilsectione?: string }
const BODY_TYPES = ['마름', '약간 마름', '보통', '약간 통통', '많이 통통'] as const
const AGE_FACTORS: Record<string, number> = { '10대': 1.04, '20대': 1.02, '30대': 1.0, '40대': 0.98, '50대': 0.95, '60대+': 0.92 }
const GENDER_FACTORS: Record<string, number> = { 남성: 1.05, 여성: 0.95, '선택 안 함': 1.0 }
const BODY_FACTORS: Record<string, number> = { 마름: 0.94, '약간 마름': 0.97, 보통: 1.0, '약간 통통': 1.04, 통통: 1.04, '많이 통통': 1.08 }
const normalizeBodyType = (value?: string) => value === '통통' ? '약간 통통' : (BODY_TYPES.includes(value as (typeof BODY_TYPES)[number]) ? value! : '보통')
const calculateWalkCalories = (profile: Profile, distanceMeters: number, durationSec: number, stepCount = 0) => {
  if (durationSec <= 0) return 0
  const estimatedMeters = distanceMeters > 0 ? distanceMeters : stepCount * 0.68
  const speedKmh = estimatedMeters > 0 ? Math.min(9, (estimatedMeters / durationSec) * 3.6) : 3.5
  const speedMPerMin = (speedKmh * 1000) / 60
  const baseMet = 1 + (0.1 * speedMPerMin) / 3.5
  const briskBonus = speedKmh > 5.0 ? (speedKmh - 5.0) * 0.55 : 0
  const met = Math.max(2.3, baseMet + briskBonus)
  const ageFactor = AGE_FACTORS[profile.age_group] ?? 1.0
  const genderFactor = GENDER_FACTORS[profile.gender] ?? 1.0
  const bodyFactor = BODY_FACTORS[profile.body_type] ?? 1.0
  const weightKg = Math.min(200, Math.max(30, Number(profile.weight_kg) || 60))
  return Number((met * ageFactor * genderFactor * bodyFactor * weightKg * (durationSec / 3600)).toFixed(1))
}
const getProfileTheme = (profile: Profile) => {
  const isYoung = profile.age_group === '10대' || profile.age_group === '20대'
  const isSenior = profile.age_group === '50대' || profile.age_group === '60대+'
  const shapeClass = isYoung ? 'theme-cloud' : isSenior ? 'theme-classic' : 'theme-modern'
  const ageClass = profile.age_group === '10대' ? 'age-10' : profile.age_group === '20대' ? 'age-20' : profile.age_group === '30대' ? 'age-30' : profile.age_group === '40대' ? 'age-40' : profile.age_group === '50대' ? 'age-50' : 'age-60'
  const toneClass = profile.gender === '여성' ? 'tone-warm' : profile.gender === '남성' ? 'tone-forest' : 'tone-natural'
  const themeLabel = `${isYoung ? '구름 풍선 스타일' : isSenior ? '단정하고 큰 글씨 스타일' : '모던 카드 스타일'} · ${profile.gender === '여성' ? '따뜻한 로즈·라벤더 톤' : profile.gender === '남성' ? '산뜻한 숲길 톤' : '내추럴 톤'}`
  const heroCopy = isYoung
    ? { eyebrow: '상큼하게 기분 전환', desc: '좋아하는 음악이나 사진과 함께 가볍게 한 바퀴 돌아볼까요?' }
    : isSenior
      ? { eyebrow: '무리 없이 편안한 걸음', desc: '오늘 내 컨디션에 맞춰 천천히, 숨 고르며 한 걸음씩 걸어봐요.' }
      : { eyebrow: '잠깐의 쉼표가 필요한 오늘', desc: '거창한 운동 대신, 지금 내딛는 가벼운 한 걸음부터 시작해 보세요.' }
  return { shapeClass, ageClass, toneClass, themeLabel, heroCopy }
}
const calorieFunFact = (calories: number, profile: Profile) => {
  if (profile.age_group === '10대' || profile.age_group === '20대') {
    const cups = Math.max(1, Math.round(calories / 110))
    return { title: `아이스 바닐라라떼 ${cups}잔`, sub: '달콤한 카페 에너지만큼 가뿐하게!' }
  }
  if (profile.age_group === '50대' || profile.age_group === '60대+') {
    const bowls = Math.max(0.5, Number((calories / 300).toFixed(1)))
    return { title: `쌀밥 ${bowls}공기`, sub: '속이 편안해지는 건강한 소모량이에요' }
  }
  const bites = Math.max(1, Math.round(calories / 125))
  return { title: `치킨 ${bites}조각`, sub: '가볍게 덜어낸 에너지예요' }
}
const WALK_SISTERS = [
  { id: 'mina', name: '미나', file: 'mina.jpg' },
  { id: 'suna', name: '수나', file: 'suna.jpg' },
  { id: 'sona', name: '소나', file: 'sona.jpg' },
  { id: 'anna', name: '안나', file: 'anna.jpg' },
  { id: 'roa', name: '로아', file: 'roa.jpg' },
] as const
const LAST_SISTER_KEY = 'walking_last_sister'
const SISTER_HONORIFIC_KEY = 'walking_sister_honorific'
const WALK_DRAFT_KEY = 'walking_draft_walk'
const WALK_RECENT_KEY = 'walking_recent_walk'
const LOCAL_PROFILE_KEY = 'walking_local_profile'
const AUTO_PAUSE_IDLE_MS = 180000
const AUTO_PAUSE_MOVE_METERS = 20
const RESUME_RADIUS_METERS = 50
const RESUME_WINDOW_MS = 3 * 60 * 60 * 1000
type WalkDraft = {
  saved_at: string
  paused_at: number
  auto_paused: boolean
  duration_sec: number
  distance_m: number
  steps: number
  route_points: RoutePoint[]
  last_point: Point | null
  route_name?: string
}
type SisterHonorific = '자동' | '오빠' | '언니' | '님'
const loadSisterHonorific = (): SisterHonorific => {
  try {
    const saved = window.localStorage.getItem(SISTER_HONORIFIC_KEY)
    if (saved === '자동' || saved === '오빠' || saved === '언니' || saved === '님') return saved
  } catch {}
  return '자동'
}
const getSisterCallName = (profile: Profile, honorific: SisterHonorific) => {
  const nick = (profile.nickname || '산책 친구').trim() || '산책 친구'
  if (honorific === '오빠') return nick.endsWith('오빠') ? nick : `${nick} 오빠`
  if (honorific === '언니') return nick.endsWith('언니') ? nick : `${nick} 언니`
  if (honorific === '님') return nick.endsWith('님') ? nick : `${nick}님`
  if (nick === '산책 친구') return '산책 친구님'
  if (profile.gender === '남성' && ['20대', '30대', '40대', '50대'].includes(profile.age_group)) {
    return nick.endsWith('오빠') ? nick : `${nick} 오빠`
  }
  if (profile.gender === '여성' && ['20대', '30대', '40대', '50대'].includes(profile.age_group)) {
    return nick.endsWith('언니') ? nick : `${nick} 언니`
  }
  return nick.endsWith('님') ? nick : `${nick}님`
}
const getSisterWeatherMessage = (sisterName: string, callName: string, weather: WeatherInfo) => {
  const label = weather.label || ''
  const temp = weather.temperature
  const isSnow = label.includes('눈') || label.includes('진눈깨비') || weather.icon === '❄️'
  const isRain = label.includes('비') || label.includes('소나기') || label.includes('우박') || label.includes('뇌우') || ['🌧️', '🌦️', '⛈️'].includes(weather.icon)
  if (isSnow) return `${callName}, 오늘 눈 소식이 있네요. 길 미끄럽지 않게 조심해서 천천히 걸으세요!`
  if (isRain) return `${callName}, 오늘 비 소식이 있네요. 미끄럽지 않게 조심해서 걸으세요!`
  if (temp !== null && temp <= 5) {
    return `${callName}, 지금 기온이 ${Math.round(temp)}도밖에 안 돼요! 쌀쌀하니까 옷 따뜻하게 챙겨 입고 나오신 거 맞죠?`
  }
  if (temp !== null && temp < 12) {
    return `${callName}, 지금 기온이 ${Math.round(temp)}도예요. 걷다 보면 몸이 따뜻해지겠지만 가벼운 겉옷 챙기시면 좋아요!`
  }
  if (temp !== null && temp >= 28) {
    return `${callName}, 지금 기온이 ${Math.round(temp)}도로 꽤 덥네요! 물 자주 드시면서 그늘 위주로 쉬엄쉬엄 걸으세요.`
  }
  if (temp !== null) {
    const sky = label && label !== '날씨 확인 중' ? `날씨도 ${label}` : '날씨도 포근해'
    return `${callName}, 지금 ${Math.round(temp)}도에 ${sky}서 걷기 딱 좋은 날이에요! 가볍게 출발해 볼까요?`
  }
  return `${callName}, 오늘도 가볍게 한 걸음 함께 걸어볼까요? 저 ${sisterName}가 옆에서 응원하고 있을게요!`
}
const pickNextSister = () => {
  try {
    const previous = window.localStorage.getItem(LAST_SISTER_KEY)
    const pool = WALK_SISTERS.filter(sister => sister.id !== previous)
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? WALK_SISTERS[0]
    window.localStorage.setItem(LAST_SISTER_KEY, chosen.id)
    return chosen
  } catch {
    return WALK_SISTERS[Math.floor(Math.random() * WALK_SISTERS.length)]
  }
}
const initialProfile: Profile = { nickname: '산책 친구', age_group: '30대', gender: '선택 안 함', body_type: '보통', weight_kg: 60 }
const cleanTrailText = (value?: string) => (value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const forestTrailToCard = (row: ForestTrailRow, index: number): Trail => {
  const intro = cleanTrailText(row.dullegilintro)
  const detail = cleanTrailText(row.dullegildetailintro)
  const description = detail || intro || '산림청이 제공하는 둘레길 정보예요.'
  const featureText = `${intro} ${detail}`
  const features = ['산림청', row.dullegilgbn || '둘레길']
  ;[['숲', '숲길'], ['계곡', '계곡길'], ['마을', '마을길'], ['들', '들길'], ['완만', '완만한 길']].forEach(([word, label]) => {
    if (featureText.includes(word) && !features.includes(label)) features.push(label)
  })
  const minuteMatch = (row.dullegiltime || '').match(/(\d+)/)
  return { id: `forest-live-${row.dullegilid || index}`, route_no: index + 1, name: row.dullegilvia || '이름 없는 둘레길', area: `${row.dullegilsections || '출발지 정보 준비 중'} ~ ${row.dullegilsectione || '도착지 정보 준비 중'}`, distance: row.dullegildistance?.trim() || '거리 정보 준비 중', minutes: minuteMatch ? Number(minuteMatch[1]) : 0, features: features.filter(Boolean).slice(0, 4), description, route_idx: row.dullegilid, data_status: 'live', data_source: '산림청 실시간 둘레길' }
}
const formatTime = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
const formatWalkDuration = (seconds: number) => {
  const minutes = Math.max(1, Math.round(seconds / 60))
  return minutes >= 60 ? `${Math.floor(minutes / 60)}시간 ${minutes % 60 ? `${minutes % 60}분` : ''}`.trim() : `${minutes}분`
}
const walkWit = (walk: Walk) => {
  const lifeSeconds = Math.max(1, Math.round(walk.duration_sec * 0.18))
  const chickenBites = Math.max(1, Math.round(walk.calories / 42))
  return `오늘 ${lifeSeconds}초의 여유를 챙겼어요 · 치킨 ${chickenBites}입만큼 가볍게!`
}
const km = (meters: number) => `${(meters / 1000).toFixed(2)}km`
const radians = (value: number) => value * Math.PI / 180
const routeDistance = (a: Point, b: Point) => {
  const r = 6371000
  const dLat = radians(b.latitude - a.latitude)
  const dLng = radians(b.longitude - a.longitude)
  const n = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 2 * r * Math.atan2(Math.sqrt(n), Math.sqrt(1 - n))
}
const QUICK_REGIONS = ['경기', '서울', '인천', '강원', '충남', '전남', '경남', '경북', '부산', '울산', '전북']
const PROVINCE_MAP: Record<string, string> = {
  서울특별시: '서울', 서울시: '서울', 서울: '서울',
  경기도: '경기', 경기: '경기',
  인천광역시: '인천', 인천시: '인천', 인천: '인천',
  강원특별자치도: '강원', 강원도: '강원', 강원: '강원',
  충청남도: '충남', 충남: '충남',
  충청북도: '충북', 충북: '충북',
  대전광역시: '대전', 대전시: '대전', 대전: '대전',
  세종특별자치시: '세종', 세종시: '세종', 세종: '세종',
  전북특별자치도: '전북', 전라북도: '전북', 전북: '전북',
  전라남도: '전남', 전남: '전남',
  광주광역시: '광주', 광주시: '광주', 광주: '광주',
  경상북도: '경북', 경북: '경북',
  경상남도: '경남', 경남: '경남',
  대구광역시: '대구', 대구시: '대구', 대구: '대구',
  울산광역시: '울산', 울산시: '울산', 울산: '울산',
  부산광역시: '부산', 부산시: '부산', 부산: '부산',
  제주특별자치도: '제주', 제주도: '제주', 제주: '제주',
}
const normalizeProvinceName = (value?: string) => {
  const clean = (value || '').trim()
  if (!clean) return ''
  for (const [alias, short] of Object.entries(PROVINCE_MAP)) {
    if (clean.includes(alias)) return short
  }
  return ''
}
const extractRegionTokens = (label: string, province: string) => {
  const normalizedProvince = province || normalizeProvinceName(label)
  const specific: string[] = []
  label.split(/\s+/).forEach(raw => {
    const token = raw.trim()
    if (!token) return
    const alias = PROVINCE_MAP[token]
    if (alias && alias === normalizedProvince) return
    const stripped = token.length >= 3 ? token.replace(/(특별자치도|특별자치시|광역시|특별시|시|군|구|동|읍|면|도)$/, '') : token
    if (stripped && stripped !== normalizedProvince && !specific.includes(stripped)) specific.push(stripped)
  })
  return { specific, province: normalizedProvince }
}
const trailSearchText = (trail: Trail) => `${trail.name} ${trail.area} ${trail.description} ${trail.features.join(' ')}`.replace(/\s+/g, '').toLowerCase()
const regionMatchScore = (trail: Trail, label: string, province: string) => {
  const { specific, province: prov } = extractRegionTokens(label, province)
  const area = (trail.area || '').replace(/\s+/g, '').toLowerCase()
  const name = (trail.name || '').replace(/\s+/g, '').toLowerCase()
  const desc = `${trail.description} ${trail.features.join(' ')}`.replace(/\s+/g, '').toLowerCase()
  if (specific.some(token => area.includes(token.toLowerCase()) || name.includes(token.toLowerCase()))) return 0
  if (specific.some(token => desc.includes(token.toLowerCase()))) return 1
  if (prov && (area.includes(prov.toLowerCase()) || name.includes(prov.toLowerCase()))) return 2
  if (prov && desc.includes(prov.toLowerCase())) return 3
  return 4
}
export default function App() {
  const [profile, setProfile] = useState<Profile>(initialProfile)
  const [profileOpen, setProfileOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [trails, setTrails] = useState<Trail[]>([])
  const [courseTrails, setCourseTrails] = useState<Trail[]>([])
  const [selected, setSelected] = useState<Trail | null>(null)
  const [walking, setWalking] = useState(false)
  const [paused, setPaused] = useState(false)
  const [autoPaused, setAutoPaused] = useState(false)
  const [resumeCandidate, setResumeCandidate] = useState<WalkDraft | null>(null)
  const [pocketMode, setPocketMode] = useState(false)
  const [pocketUnlockHint, setPocketUnlockHint] = useState(false)
  const [wakeLockActive, setWakeLockActive] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [distance, setDistance] = useState(0)
  const [steps, setSteps] = useState(0)
  const [routePoints, setRoutePoints] = useState<RoutePoint[]>([])
  const [report, setReport] = useState<Walk | null>(null)
  const [savedWalks, setSavedWalks] = useState<Walk[]>([])
  const [replayWalk, setReplayWalk] = useState<Walk | null>(null)
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedWalkIds, setSelectedWalkIds] = useState<number[]>([])
  const [renameTarget, setRenameTarget] = useState<Walk | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [gpsAvailable, setGpsAvailable] = useState<boolean | null>(null)
  const [locationForm, setLocationForm] = useState(false)
  const [locationMode, setLocationMode] = useState<'gps' | 'manual'>('gps')
  const [placeInput, setPlaceInput] = useState('')
  const [activeRegionLabel, setActiveRegionLabel] = useState('')
  const [activeProvince, setActiveProvince] = useState('')
  const [locationCalibrated, setLocationCalibrated] = useState(false)
  const [locating, setLocating] = useState(false)
  const [searchingRegion, setSearchingRegion] = useState(false)
  const [nearbyLocation, setNearbyLocation] = useState<Point | null>(null)
  const [mapPosition, setMapPosition] = useState<MapCoord>({ latitude: 37.5665, longitude: 126.978 })
  const [mapZoom, setMapZoom] = useState(14)
  const [locationMapOpen, setLocationMapOpen] = useState(false)
  const [editingLocation, setEditingLocation] = useState(false)
  const [applyingLocation, setApplyingLocation] = useState(false)
  const [weather, setWeather] = useState<WeatherInfo>({ ok: false, temperature: null, icon: '☀️', label: '날씨 확인 중', advice: '현재 위치의 날씨를 불러오고 있어요.' })
  const [weatherOpen, setWeatherOpen] = useState(false)
  const [heroSister] = useState(() => pickNextSister())
  const [sisterActive, setSisterActive] = useState(false)
  const [sisterHonorific, setSisterHonorific] = useState<SisterHonorific>(() => loadSisterHonorific())
  const [letterOpen, setLetterOpen] = useState(false)
  const [simpleMode, setSimpleMode] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [coursesOpen, setCoursesOpen] = useState(false)
  const [trailsOpen, setTrailsOpen] = useState(false)
  const [courseLimit, setCourseLimit] = useState(6)
  const watchId = useRef<number | null>(null)
  const lastPoint = useRef<Point | null>(null)
  const anchorPointRef = useRef<Point | null>(null)
  const startAt = useRef<number | null>(null)
  const accumulatedSecondsRef = useRef(0)
  const activeSegmentStartRef = useRef<number | null>(null)
  const lastMovedAtRef = useRef(0)
  const lastRecordedAt = useRef(0)
  const pausedRef = useRef(false)
  const autoPausedRef = useRef(false)
  const distanceRef = useRef(0)
  const stepsRef = useRef(0)
  const routePointsRef = useRef<RoutePoint[]>([])
  const stepPeak = useRef(0)
  const lastStepAt = useRef(0)
  const longPressTimer = useRef<number | null>(null)
  const longPressTriggered = useRef(false)
  const savedHonorificRef = useRef<SisterHonorific>(sisterHonorific)
  const savedProfileRef = useRef<Profile>(initialProfile)
  const weatherBoxRef = useRef<HTMLDivElement | null>(null)
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null)
  const pocketTapTimer = useRef<number | null>(null)
  useEffect(() => { void loadInitial() }, [])
  useEffect(() => {
    if (!weatherOpen) return
    const handleOutside = (event: PointerEvent) => {
      if (weatherBoxRef.current && !weatherBoxRef.current.contains(event.target as Node)) setWeatherOpen(false)
    }
    window.addEventListener('pointerdown', handleOutside)
    return () => window.removeEventListener('pointerdown', handleOutside)
  }, [weatherOpen])
  useEffect(() => {
    let active = true
    void api(`weather?lat=${mapPosition.latitude}&lng=${mapPosition.longitude}`)
      .then(res => res.ok ? res.json() : null)
      .then((data: WeatherInfo | null) => { if (active && data) setWeather(data) })
      .catch(() => {})
    return () => { active = false }
  }, [mapPosition.latitude, mapPosition.longitude])
  useEffect(() => {
    distanceRef.current = distance
    stepsRef.current = steps
    routePointsRef.current = routePoints
  }, [distance, steps, routePoints])
  useEffect(() => {
    if (!walking || paused) return
    const timer = window.setInterval(() => {
      const now = Date.now()
      const currentSegment = activeSegmentStartRef.current ? Math.floor((now - activeSegmentStartRef.current) / 1000) : 0
      const totalSec = accumulatedSecondsRef.current + currentSegment
      setSeconds(totalSec)
      if (lastPoint.current && lastMovedAtRef.current > 0 && now - lastMovedAtRef.current >= AUTO_PAUSE_IDLE_MS) {
        pauseWalk(true, totalSec)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [walking, paused])
  useEffect(() => () => stopSensors(), [])
  useEffect(() => {
    if (!walking) return
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void requestWakeLock()
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [walking])
  async function loadInitial() {
    await Promise.all([loadProfile(), loadTrails(), loadWalks()])
    setLoading(false)
  }
  async function loadProfile() {
    let localProfile: Profile | null = null
    try {
      const raw = window.localStorage.getItem(LOCAL_PROFILE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Profile
        if (parsed && parsed.nickname) {
          localProfile = { ...parsed, body_type: normalizeBodyType(parsed.body_type) }
          setProfile(localProfile)
          savedProfileRef.current = localProfile
        }
      }
    } catch {}
    try {
      const response = await api('profile')
      const saved = await response.json()
      if (saved) {
        const normalized = { ...saved, body_type: normalizeBodyType(saved.body_type) }
        setProfile(normalized)
        savedProfileRef.current = normalized
        try { window.localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(normalized)) } catch {}
      } else if (localProfile) {
        void api('profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(localProfile) }).catch(() => {})
      }
    } catch { if (!localProfile) setNotice('프로필을 불러오지 못했어요. 기본 정보로 계속할게요.') }
  }
  async function loadTrails() {
    const forestUrl = `${import.meta.env.BASE_URL}api/dataproxy/26a997ba-c058-47a0-acea-3bcf7ad10e7b/ce135e80-1c12-4ed9-b03f-e61ed8131c95?page=1&size=100`
    try {
      const [combinedResult, courseResult, forestResult] = await Promise.allSettled([
        api(`trails?updated_at=${Date.now()}`, { cache: 'no-store' }),
        api(`durunubi-courses?limit=176&updated_at=${Date.now()}`, { cache: 'no-store' }),
        fetch(forestUrl, { cache: 'no-store' }),
      ])
      const baseTrails: Trail[] = []
      let courseItems: Trail[] = []
      let forestTrails: Trail[] = []
      if (combinedResult.status === 'fulfilled' && combinedResult.value.ok) {
        const combined: TrailResponse = await combinedResult.value.json()
        baseTrails.push(...(combined.trails || []).filter(trail => trail.data_source !== '산림청 숲서비스 및 둘레길'))
      }
      if (courseResult.status === 'fulfilled' && courseResult.value.ok) {
        const courseData: { items?: Trail[] } = await courseResult.value.json()
        courseItems = courseData.items || []
      }
      if (forestResult.status === 'fulfilled' && forestResult.value.ok && (forestResult.value.headers.get('content-type') || '').includes('application/json')) {
        try {
          const forestData: { rows?: ForestTrailRow[] } = await forestResult.value.json()
          forestTrails = (forestData.rows || []).map((row, index) => forestTrailToCard(row, index))
        } catch { /* 로컬 환경 등 JSON이 아닌 응답은 백엔드 fallback으로 전환합니다. */ }
      }
      if (!forestTrails.length) {
        try {
          const fallbackRes = await api(`forest-trails?limit=50&updated_at=${Date.now()}`, { cache: 'no-store' })
          if (fallbackRes.ok) {
            const fallbackData: { items?: Trail[] } = await fallbackRes.json()
            forestTrails = fallbackData.items || []
          }
        } catch { /* fallback 실패 시에도 두루누비 데이터는 정상 표시합니다. */ }
      }
      setCourseTrails(courseItems)
      setTrails([...baseTrails, ...forestTrails])
      if (!baseTrails.length && !courseItems.length) {
        setNotice('추천 정보를 준비하지 못했어요. 잠시 후 다시 시도해 주세요.')
      }
    } catch {
      setNotice('추천 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.')
    }
  }
  async function loadWalks() {
    try { const response = await api('walks'); setSavedWalks(await response.json()) }
    catch { /* 이전 기록은 필수 화면을 방해하지 않도록 조용히 건너뜁니다. */ }
  }
  function openProfileModal() {
    savedProfileRef.current = profile
    savedHonorificRef.current = sisterHonorific
    setProfileOpen(true)
  }
  function closeProfileModal() {
    setProfile(savedProfileRef.current)
    setSisterHonorific(savedHonorificRef.current)
    setProfileOpen(false)
  }
  async function saveProfile() {
    if (!profile.nickname.trim()) return setNotice('닉네임을 입력해 주세요.')
    try {
      try { window.localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile)) } catch {}
      await api('profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(profile) })
      try { window.localStorage.setItem(SISTER_HONORIFIC_KEY, sisterHonorific) } catch {}
      savedProfileRef.current = profile
      savedHonorificRef.current = sisterHonorific
      setProfileOpen(false)
      setNotice('프로필을 저장했어요.')
    } catch { setNotice('저장에 실패했어요. 잠시 후 다시 시도해 주세요.') }
  }
  async function resolveCoordLabel(latitude: number, longitude: number, fallbackLabel = '현재 위치') {
    try {
      const response = await api(`reverse-geocode?lat=${latitude}&lng=${longitude}`)
      if (response.ok) {
        const data: { label?: string; province?: string } = await response.json()
        return { label: data.label || fallbackLabel, province: data.province || normalizeProvinceName(data.label) }
      }
    } catch { /* 역지오코딩 실패 시 기본 라벨 사용 */ }
    return { label: fallbackLabel, province: normalizeProvinceName(fallbackLabel) }
  }
  function locateNearby() {
    setLocationMode('gps')
    setLocationForm(false)
    setEditingLocation(false)
    if (!navigator.geolocation) {
      setLocationMapOpen(true)
      setActiveRegionLabel(current => current || '서울')
      setActiveProvince(current => current || '서울')
      return setNotice('이 기기에서는 GPS를 지원하지 않아 기본 지도를 열었어요. [위치 수정]으로 내 위치를 옮겨 보세요.')
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(async position => {
      const point = { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy }
      setNearbyLocation(point)
      setMapPosition({ latitude: point.latitude, longitude: point.longitude })
      setMapZoom(15)
      setLocationMapOpen(true)
      setLocationCalibrated(false)
      setQuery('')
      const resolved = await resolveCoordLabel(point.latitude, point.longitude, '현재 위치')
      setActiveRegionLabel(resolved.label)
      setActiveProvince(resolved.province)
      setLocating(false)
      setCoursesOpen(true)
      setTrailsOpen(true)
      setNotice(`현재 위치(${resolved.label})를 지도에서 확인했어요. 위치가 어긋나면 [위치 수정]으로 보정해 보세요.`)
    }, () => {
      setLocating(false)
      setLocationMapOpen(true)
      setActiveRegionLabel(current => current || '서울')
      setActiveProvince(current => current || '서울')
      setNotice('위치 권한을 사용할 수 없어 기본 지도를 열었어요. [위치 수정]으로 내 위치를 직접 지정해 보세요.')
    }, { enableHighAccuracy: true, maximumAge: 60000, timeout: 10000 })
  }
  function countSteps(event: DeviceMotionEvent) {
    const value = event.accelerationIncludingGravity
    if (!value) return
    const magnitude = Math.sqrt((value.x || 0) ** 2 + (value.y || 0) ** 2 + (value.z || 0) ** 2)
    const now = Date.now()
    if (pausedRef.current) return
    if (magnitude > 12.2 && stepPeak.current <= 12.2 && now - lastStepAt.current > 280) { setSteps(current => current + 1); lastStepAt.current = now }
    stepPeak.current = magnitude
  }
  async function requestWakeLock() {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void>; addEventListener?: (type: string, cb: () => void) => void }> } }
      if (!nav.wakeLock) { setWakeLockActive(false); return }
      if (wakeLockRef.current) return
      const sentinel = await nav.wakeLock.request('screen')
      wakeLockRef.current = sentinel
      setWakeLockActive(true)
      sentinel.addEventListener?.('release', () => {
        wakeLockRef.current = null
        setWakeLockActive(false)
      })
    } catch {
      setWakeLockActive(false)
    }
  }
  function releaseWakeLock() {
    if (wakeLockRef.current) {
      void wakeLockRef.current.release().catch(() => {})
      wakeLockRef.current = null
    }
    setWakeLockActive(false)
  }
  function handlePocketUnlockTap() {
    if (pocketUnlockHint) {
      if (pocketTapTimer.current !== null) window.clearTimeout(pocketTapTimer.current)
      pocketTapTimer.current = null
      setPocketUnlockHint(false)
      setPocketMode(false)
      return
    }
    setPocketUnlockHint(true)
    if (pocketTapTimer.current !== null) window.clearTimeout(pocketTapTimer.current)
    pocketTapTimer.current = window.setTimeout(() => {
      setPocketUnlockHint(false)
      pocketTapTimer.current = null
    }, 1800)
  }
  function saveWalkDraft(totalSec: number, isAuto: boolean) {
    try {
      const payload: WalkDraft = {
        saved_at: new Date().toISOString(),
        paused_at: Date.now(),
        auto_paused: isAuto,
        duration_sec: totalSec,
        distance_m: distanceRef.current,
        steps: stepsRef.current,
        route_points: routePointsRef.current,
        last_point: lastPoint.current,
        route_name: activeRegionLabel || selected?.area || selected?.name || '현재 위치 산책',
      }
      window.localStorage.setItem(WALK_DRAFT_KEY, JSON.stringify(payload))
    } catch {}
  }
  function saveRecentWalk(walk: Walk, lastPt: Point | null) {
    try {
      if (!walk.route_points.length && !lastPt) return
      const fallbackLast = walk.route_points[walk.route_points.length - 1]
      const payload: WalkDraft = {
        saved_at: new Date().toISOString(),
        paused_at: Date.now(),
        auto_paused: false,
        duration_sec: walk.duration_sec,
        distance_m: walk.distance_m,
        steps: walk.steps,
        route_points: walk.route_points,
        last_point: lastPt || (fallbackLast ? { latitude: fallbackLast.latitude, longitude: fallbackLast.longitude, accuracy: fallbackLast.accuracy } : null),
        route_name: walk.route_name,
      }
      window.localStorage.setItem(WALK_RECENT_KEY, JSON.stringify(payload))
    } catch {}
  }
  function loadResumeCandidate(): WalkDraft | null {
    const now = Date.now()
    for (const key of [WALK_DRAFT_KEY, WALK_RECENT_KEY]) {
      try {
        const raw = window.localStorage.getItem(key)
        if (!raw) continue
        const parsed = JSON.parse(raw) as WalkDraft
        if (!parsed || !parsed.paused_at || now - parsed.paused_at > RESUME_WINDOW_MS) continue
        const fallbackPoint = parsed.route_points?.[parsed.route_points.length - 1]
        const anchor = parsed.last_point || (fallbackPoint ? { latitude: fallbackPoint.latitude, longitude: fallbackPoint.longitude, accuracy: fallbackPoint.accuracy } : null)
        if (!anchor) continue
        return { ...parsed, last_point: anchor }
      } catch {}
    }
    return null
  }
  function clearWalkDraft() {
    try { window.localStorage.removeItem(WALK_DRAFT_KEY) } catch {}
  }
  function clearResumeHistory() {
    clearWalkDraft()
    try { window.localStorage.removeItem(WALK_RECENT_KEY) } catch {}
  }
  function pauseWalk(isAuto = false, knownSeconds?: number) {
    if (pausedRef.current) return
    const now = Date.now()
    const currentSegment = activeSegmentStartRef.current ? Math.floor((now - activeSegmentStartRef.current) / 1000) : 0
    const totalSec = knownSeconds ?? (accumulatedSecondsRef.current + currentSegment)
    accumulatedSecondsRef.current = totalSec
    activeSegmentStartRef.current = null
    pausedRef.current = true
    autoPausedRef.current = isAuto
    setSeconds(totalSec)
    setPaused(true)
    setAutoPaused(isAuto)
    saveWalkDraft(totalSec, isAuto)
    setNotice(isAuto ? '3분간 이동이 없어 휴식으로 판단하고 자동 일시 정지 및 임시 저장했어요.' : '산책을 잠시 일시 정지하고 현재 경로를 임시 저장했어요.')
  }
  function resumeWalk(isAuto = false) {
    if (!pausedRef.current) return
    const now = Date.now()
    activeSegmentStartRef.current = now
    lastMovedAtRef.current = now
    anchorPointRef.current = lastPoint.current
    pausedRef.current = false
    autoPausedRef.current = false
    setPaused(false)
    setAutoPaused(false)
    setNotice(isAuto ? '움직임이 다시 감지되어 산책 기록을 이어서 재개했어요!' : '산책 기록을 다시 이어서 시작했어요!')
  }
  function stopSensors() {
    if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current)
    watchId.current = null
    window.removeEventListener('devicemotion', countSteps)
    releaseWakeLock()
    if (pocketTapTimer.current !== null) {
      window.clearTimeout(pocketTapTimer.current)
      pocketTapTimer.current = null
    }
  }
  function recordPosition(position: GeolocationPosition) {
    const point = { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy }
    const now = Date.now()
    setGpsAvailable(true)
    if (point.accuracy > 60) {
      setNotice(`GPS 신호가 약해요 (오차 약 ${Math.round(point.accuracy)}m). 선명한 위치를 기다리는 중이에요.`)
      return
    }
    if (!lastPoint.current) {
      lastPoint.current = point
      anchorPointRef.current = point
      lastRecordedAt.current = now
      lastMovedAtRef.current = now
      setRoutePoints([{ ...point, recorded_at: new Date(now).toISOString() }])
      setNotice(`GPS 경로를 기록하고 있어요 (정확도 약 ${Math.round(point.accuracy)}m · 25m 이동 시 자동 기록)`)
      return
    }
    const segment = routeDistance(lastPoint.current, point)
    const elapsedSec = Math.max((now - lastRecordedAt.current) / 1000, 0.1)
    if (segment >= 100 && (elapsedSec <= 2 || segment / elapsedSec > 35)) {
      setNotice('순간 GPS 튐을 걸러내고 있어요. 계속 걸으시면 정상 경로로 이어져요.')
      return
    }
    if (anchorPointRef.current && routeDistance(anchorPointRef.current, point) >= AUTO_PAUSE_MOVE_METERS) {
      anchorPointRef.current = point
      lastMovedAtRef.current = now
    }
    if (pausedRef.current) {
      if (autoPausedRef.current && segment >= 25) {
        resumeWalk(true)
        setDistance(total => total + segment)
        setRoutePoints(points => [...points, { ...point, recorded_at: new Date(now).toISOString() }])
        lastPoint.current = point
        lastRecordedAt.current = now
      }
      return
    }
    if (segment >= 25) {
      setDistance(total => total + segment)
      setRoutePoints(points => [...points, { ...point, recorded_at: new Date(now).toISOString() }])
      lastPoint.current = point
      lastRecordedAt.current = now
      lastMovedAtRef.current = now
      anchorPointRef.current = point
      setNotice(`GPS 경로를 기록하고 있어요 (정확도 약 ${Math.round(point.accuracy)}m · +${Math.round(segment)}m 이동)`)
    }
  }
  function startSensors() {
    if (!navigator.geolocation) { setGpsAvailable(false); setLocationForm(true); setWalking(false); releaseWakeLock(); return setNotice('이 기기에서는 위치 측정을 지원하지 않아요. 아래에 현재 위치를 입력해 주세요.') }
    setGpsAvailable(null)
    watchId.current = navigator.geolocation.watchPosition(recordPosition, () => { setGpsAvailable(false); setLocationForm(true); setWalking(false); stopSensors(); setNotice('GPS 권한을 사용할 수 없어요. 위치 권한을 허용하면 산책 경로를 기록할 수 있어요.') }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 })
    const motionEvent = typeof DeviceMotionEvent !== 'undefined' ? (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }) : null
    if (motionEvent && typeof motionEvent.requestPermission === 'function') {
      void motionEvent.requestPermission().then(state => {
        if (state === 'granted') window.addEventListener('devicemotion', countSteps)
      }).catch(() => {})
    } else {
      window.addEventListener('devicemotion', countSteps)
    }
  }
  function beginFreshWalk() {
    setResumeCandidate(null)
    setReport(null); setReplayWalk(null); setSeconds(0); setDistance(0); setSteps(0); setRoutePoints([]); setPocketMode(false); setPocketUnlockHint(false); setPaused(false); setAutoPaused(false)
    clearResumeHistory()
    lastPoint.current = null; anchorPointRef.current = null; lastRecordedAt.current = 0; stepPeak.current = 0; lastStepAt.current = 0
    const now = Date.now()
    startAt.current = now; accumulatedSecondsRef.current = 0; activeSegmentStartRef.current = now; lastMovedAtRef.current = now
    pausedRef.current = false; autoPausedRef.current = false
    setWalking(true)
    void requestWakeLock()
    startSensors()
  }
  function confirmResumeWalk(candidate: WalkDraft) {
    setResumeCandidate(null)
    setReport(null); setReplayWalk(null); setPocketMode(false); setPocketUnlockHint(false); setPaused(false); setAutoPaused(false)
    const now = Date.now()
    const restMinutes = Math.max(1, Math.round((now - candidate.paused_at) / 60000))
    const basePoints = Array.isArray(candidate.route_points) ? [...candidate.route_points] : []
    const anchor = candidate.last_point
    if (anchor) {
      basePoints.push({
        latitude: anchor.latitude,
        longitude: anchor.longitude,
        accuracy: anchor.accuracy,
        recorded_at: new Date(now).toISOString(),
        rest_minutes: restMinutes,
      })
    }
    setSeconds(candidate.duration_sec)
    setDistance(candidate.distance_m)
    setSteps(candidate.steps)
    setRoutePoints(basePoints)
    lastPoint.current = anchor
    anchorPointRef.current = anchor
    lastRecordedAt.current = now
    stepPeak.current = 0; lastStepAt.current = 0
    startAt.current = now
    accumulatedSecondsRef.current = candidate.duration_sec
    activeSegmentStartRef.current = now
    lastMovedAtRef.current = now
    pausedRef.current = false; autoPausedRef.current = false
    clearWalkDraft()
    setWalking(true)
    void requestWakeLock()
    startSensors()
    setNotice(`이전 산책에 이어서 걷기를 시작했어요! (멈춘 지점에 ${restMinutes}분 휴식 핀 기록됨)`)
  }
  function startWalk() {
    const candidate = loadResumeCandidate()
    if (!candidate || !candidate.last_point || !navigator.geolocation) {
      beginFreshWalk()
      return
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        const currentPoint: Point = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy }
        const dist = routeDistance(candidate.last_point!, currentPoint)
        if (dist <= RESUME_RADIUS_METERS) {
          setResumeCandidate(candidate)
        } else {
          beginFreshWalk()
        }
      },
      () => beginFreshWalk(),
      { enableHighAccuracy: true, timeout: 4500, maximumAge: 10000 },
    )
  }
  async function applyRegionSearch(regionTerm: string) {
    const locationName = regionTerm.trim()
    if (!locationName) return setNotice('지역명을 입력해 주세요. (예: 경기, 서울, 부산, 강원)')
    setLocationMode('manual')
    setLocationForm(true)
    setPlaceInput(locationName)
    setSearchingRegion(true)
    setEditingLocation(false)
    setLocationCalibrated(false)
    setQuery('')
    try {
      const response = await api(`geocode?q=${encodeURIComponent(locationName)}`)
      if (response.ok) {
        const data: { latitude: number; longitude: number; label?: string; province?: string } = await response.json()
        const label = data.label || locationName
        const province = data.province || normalizeProvinceName(locationName) || normalizeProvinceName(label)
        const isProvinceOnly = QUICK_REGIONS.includes(locationName) || Boolean(PROVINCE_MAP[locationName])
        setMapPosition({ latitude: data.latitude, longitude: data.longitude })
        setNearbyLocation({ latitude: data.latitude, longitude: data.longitude, accuracy: 0 })
        setMapZoom(isProvinceOnly ? 10 : 13)
        setActiveRegionLabel(label)
        setActiveProvince(province)
        setLocationMapOpen(true)
        setCoursesOpen(true)
        setTrailsOpen(true)
        setNotice(province && label !== province ? `‘${label}’ 위치를 지도에 띄웠어요. ${province} 권역 추천 코스도 함께 보여드려요.` : `‘${label}’ 지역을 지도에 띄웠어요. 필요하면 [위치 수정]으로 정확히 옮겨 보세요.`)
      } else {
        throw new Error('geocode failed')
      }
    } catch {
      const province = normalizeProvinceName(locationName)
      setActiveRegionLabel(locationName)
      setActiveProvince(province)
      setLocationMapOpen(true)
      setCoursesOpen(true)
      setTrailsOpen(true)
      setNotice(`‘${locationName}’ 기준으로 추천 코스를 정리했어요. 지도에서 [위치 수정]으로 직접 찍을 수도 있어요.`)
    } finally {
      setSearchingRegion(false)
    }
  }
  function submitManualLocation(event: React.FormEvent) {
    event.preventDefault()
    void applyRegionSearch(placeInput)
  }
  async function applyCalibratedPosition(coord: MapCoord) {
    setApplyingLocation(true)
    try {
      const resolved = await resolveCoordLabel(coord.latitude, coord.longitude, activeRegionLabel || '보정한 위치')
      setMapPosition(coord)
      setNearbyLocation({ latitude: coord.latitude, longitude: coord.longitude, accuracy: 0 })
      setMapZoom(15)
      setActiveRegionLabel(resolved.label)
      setActiveProvince(resolved.province)
      setLocationCalibrated(true)
      setEditingLocation(false)
      setLocationMapOpen(false)
      setCoursesOpen(true)
      setTrailsOpen(true)
      setNotice(`내 위치를 ‘${resolved.label}’으로 보정했어요.${resolved.province ? ` ${resolved.province} 지역 추천 코스를 함께 보여드려요.` : ''}`)
    } finally {
      setApplyingLocation(false)
    }
  }
  function clearLocationSelection() {
    setQuery('')
    setActiveRegionLabel('')
    setActiveProvince('')
    setPlaceInput('')
    setNearbyLocation(null)
    setLocationCalibrated(false)
    setLocationMapOpen(false)
    setEditingLocation(false)
  }
  async function stopWalk() {
    if (!walking) return
    const now = Date.now()
    const finalSeconds = pausedRef.current
      ? accumulatedSecondsRef.current
      : accumulatedSecondsRef.current + (activeSegmentStartRef.current ? Math.floor((now - activeSegmentStartRef.current) / 1000) : 0)
    const lastSavedPoint = lastPoint.current
    stopSensors(); setWalking(false); setPaused(false); setAutoPaused(false); setPocketMode(false); setPocketUnlockHint(false)
    pausedRef.current = false; autoPausedRef.current = false
    clearWalkDraft()
    const safeSeconds = Math.max(finalSeconds, 1)
    setSeconds(finalSeconds)
    const calories = calculateWalkCalories(profile, distance, safeSeconds, steps)
    const walk: Walk = { route_name: activeRegionLabel || selected?.area || selected?.name || '현재 위치 산책', distance_m: distance, steps, duration_sec: safeSeconds, calories, route_points: routePoints }
    saveRecentWalk(walk, lastSavedPoint)
    try {
      const response = await api('walks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(walk) })
      const saved: Walk = await response.json()
      setSavedWalks(items => [saved, ...items])
      setReport(saved)
      setReplayWalk(saved)
      setHistoryOpen(true)
    } catch { setReport(walk); setReplayWalk(walk); setHistoryOpen(true); setNotice('기록은 화면에 표시되지만 저장은 잠시 실패했어요.') }
  }
  function toggleWalkSelection(walk: Walk) {
    if (!walk.id) return
    setSelectedWalkIds(ids => ids.includes(walk.id!) ? ids.filter(id => id !== walk.id) : [...ids, walk.id!])
  }
  function enterSelectionMode(walk: Walk) {
    if (!walk.id) return
    setSelectionMode(true)
    setSelectedWalkIds(ids => ids.includes(walk.id!) ? ids : [...ids, walk.id!])
    setReplayWalk(null)
  }
  function exitSelectionMode() {
    setSelectionMode(false)
    setSelectedWalkIds([])
  }
  function beginLongPress(walk: Walk) {
    longPressTriggered.current = false
    if (longPressTimer.current !== null) window.clearTimeout(longPressTimer.current)
    longPressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true
      enterSelectionMode(walk)
      if (navigator.vibrate) navigator.vibrate(35)
    }, 600)
  }
  function cancelLongPress() {
    if (longPressTimer.current !== null) window.clearTimeout(longPressTimer.current)
    longPressTimer.current = null
  }
  function handleHistoryCardClick(walk: Walk) {
    if (longPressTriggered.current) {
      longPressTriggered.current = false
      return
    }
    if (selectionMode) toggleWalkSelection(walk)
    else setReplayWalk(current => current?.id === walk.id ? null : walk)
  }
  async function deleteSelectedWalks() {
    if (!selectedWalkIds.length) return
    try {
      await Promise.all(selectedWalkIds.map(id => api(`walks/${id}`, { method: 'DELETE' })))
      setSavedWalks(items => items.filter(walk => !walk.id || !selectedWalkIds.includes(walk.id)))
      setReplayWalk(null)
      exitSelectionMode()
      setNotice('선택한 산책 기록을 지웠어요.')
    } catch { setNotice('기록을 지우지 못했어요. 잠시 후 다시 시도해 주세요.') }
  }
  function openRename() {
    if (selectedWalkIds.length !== 1) return setNotice('이름 수정은 기록 한 개를 선택한 뒤 이용해 주세요.')
    const target = savedWalks.find(walk => walk.id === selectedWalkIds[0])
    if (!target) return
    setRenameTarget(target)
    setRenameValue(target.route_name || '현재 위치 산책')
  }
  async function saveWalkName(event: React.FormEvent) {
    event.preventDefault()
    const name = renameValue.trim()
    if (!renameTarget?.id || !name) return setNotice('산책 이름을 입력해 주세요.')
    try {
      await api(`walks/${renameTarget.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ route_name: name }) })
      setSavedWalks(items => items.map(walk => walk.id === renameTarget.id ? { ...walk, route_name: name } : walk))
      setReplayWalk(current => current?.id === renameTarget.id ? { ...current, route_name: name } : current)
      setRenameTarget(null)
      exitSelectionMode()
      setNotice('산책 이름을 바꿨어요.')
    } catch { setNotice('이름을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요.') }
  }
  const regionFilterActive = Boolean(activeRegionLabel || activeProvince)
  const matchesQuery = (trail: Trail) => {
    const trimmed = query.trim()
    if (trimmed) {
      const haystack = trailSearchText(trail)
      const directTerm = trimmed.replace(/\s+/g, '').toLowerCase()
      const normalizedProv = normalizeProvinceName(trimmed).toLowerCase()
      return haystack.includes(directTerm) || Boolean(normalizedProv && haystack.includes(normalizedProv))
    }
    if (regionFilterActive) {
      return regionMatchScore(trail, activeRegionLabel, activeProvince) < 4
    }
    return true
  }
  const filtered = trails
    .filter(matchesQuery)
    .map(trail => ({
      ...trail,
      nearbyDistance: nearbyLocation && trail.latitude !== undefined && trail.longitude !== undefined ? routeDistance(nearbyLocation, { latitude: trail.latitude, longitude: trail.longitude, accuracy: 0 }) : undefined,
      locationScore: regionFilterActive ? regionMatchScore(trail, activeRegionLabel, activeProvince) : 0,
    }))
    .sort((left, right) => {
      if (left.locationScore !== right.locationScore) return left.locationScore - right.locationScore
      return nearbyLocation ? (left.nearbyDistance ?? Number.MAX_SAFE_INTEGER) - (right.nearbyDistance ?? Number.MAX_SAFE_INTEGER) : 0
    })
  const visibleCourseTrails = courseTrails
    .filter(matchesQuery)
    .sort((left, right) => regionFilterActive ? regionMatchScore(left, activeRegionLabel, activeProvince) - regionMatchScore(right, activeRegionLabel, activeProvince) : 0)
  const displayedCourseTrails = (query.trim() || regionFilterActive) ? visibleCourseTrails.slice(0, Math.max(courseLimit, 12)) : visibleCourseTrails.slice(0, courseLimit)
  const gpsDistanceCount = filtered.filter(trail => trail.nearbyDistance !== undefined).length
  const recommendationBasis = regionFilterActive
    ? (activeProvince && activeRegionLabel !== activeProvince ? `‘${activeRegionLabel}’ · ${activeProvince} 권역 추천 순` : `‘${activeRegionLabel || activeProvince}’ 지역 추천 순`)
    : nearbyLocation
      ? (gpsDistanceCount ? `현재 위치 기준 가까운 순 (${gpsDistanceCount}곳)` : '현재 위치 확인됨 · 지역 정보 기준')
      : '공공데이터 대표 길·둘레길 순'
  const searchSummary = query.trim()
    ? `“${query}” 검색 결과`
    : regionFilterActive
      ? `${locationCalibrated ? '보정 위치' : '선택 지역'}: ${activeRegionLabel || activeProvince}`
      : '전체 추천 코스'
  const liveCalories = walking ? calculateWalkCalories(profile, distance, seconds, steps) : 0
  const calories = walking ? liveCalories : (report?.calories ?? 0)
  const previewHalfHourKcal = calculateWalkCalories(profile, 2250, 1800)
  const previewOneHourKcal = calculateWalkCalories(profile, 4500, 3600)
  const profileTheme = getProfileTheme(profile)
  const funFact = calorieFunFact(calories, profile)
  const simpleRecommendations = (displayedCourseTrails.length ? displayedCourseTrails : filtered).slice(0, 3)
  const recentWalks = savedWalks.slice(0, 2)
  const sisterCallName = getSisterCallName(profile, sisterHonorific)
  const sisterMessage = getSisterWeatherMessage(heroSister.name, sisterCallName, weather)
  return <div className={`app-shell ${profileTheme.shapeClass} ${profileTheme.ageClass} ${profileTheme.toneClass} ${simpleMode ? 'simple-mode' : ''}`}>{loading && <div className="initial-splash-overlay" role="status" aria-live="polite"><div className="initial-splash-card"><div className="initial-splash-logo"><img src={`${import.meta.env.BASE_URL}sisters/${heroSister.file}`} alt="" /></div><strong>걷기 좋은 날</strong><p>걷기 좋은 날 날씨를 불러오는 중입니다...</p><small>잠시만 기다려 주세요, 곧 산책길이 열려요</small></div></div>}<header className="topbar"><div className="topbar-brand" ref={weatherBoxRef}><p className="eyebrow">오늘도 가볍게,</p><div className="brand-row"><h1>걷기 좋은 날</h1><button type="button" className="weather-pill" onClick={() => setWeatherOpen(open => !open)} aria-expanded={weatherOpen} aria-label={`현재 날씨 ${weather.label}`} title={`${weather.label} · 눌러서 자세히 보기`}><span aria-hidden="true">{weather.icon}</span>{weather.temperature !== null && <b>{Math.round(weather.temperature)}°</b>}</button></div>{weatherOpen && <div className="weather-popover" role="status"><div className="weather-popover-head"><strong>{activeRegionLabel || activeProvince || '서울'} · {weather.label}{weather.temperature !== null ? ` ${weather.temperature.toFixed(1)}°C` : ''}</strong><button type="button" className="weather-close" onClick={() => setWeatherOpen(false)} aria-label="날씨 안내 닫기">×</button></div><p>{weather.advice}</p></div>}</div><div className="topbar-actions"><button className={`simple-mode-toggle ${simpleMode ? 'active' : ''}`} onClick={() => setSimpleMode(value => !value)} aria-pressed={simpleMode} aria-label={simpleMode ? '전체 기능 보기' : '간편모드 켜기'}><span aria-hidden="true">{simpleMode ? '☰' : '◐'}</span><small>{simpleMode ? '전체' : '간편'}</small></button><button className="profile-chip" onClick={openProfileModal} aria-label="프로필 수정"><b>{profile.nickname}</b><small>{profile.age_group} · {profile.body_type}</small></button></div></header><main>{simpleMode ? <section className="simple-home" aria-label="간편모드"><div className="simple-welcome"><p className="eyebrow">간편모드</p><h2>{profile.nickname}님,<br/>오늘도 가볍게 걸어볼까요?</h2><p>걷기 기록과 오늘의 변화만 간단하게 확인해요.</p></div><section className="simple-today" aria-label="오늘의 걷기"><p className="eyebrow">오늘의 걷기</p><strong>{walking ? formatTime(seconds) : report ? formatWalkDuration(report.duration_sec) : '아직 시작 전'}</strong><span>{walking ? '기록 중인 시간' : report ? `${km(report.distance_m)} · ${report.calories.toFixed(1)} kcal` : '버튼을 누르면 GPS 기록을 시작해요'}</span><button className={`simple-walk-button ${walking ? 'stop' : ''}`} onClick={walking ? stopWalk : startWalk}>{walking ? '걷기 종료하기' : '지금 걷기 시작'} <span>{walking ? '■' : '▶'}</span></button>{walking && <div className="simple-walk-tools"><p className="simple-recording">{paused ? (autoPaused ? '⏸ 자동 일시 정지됨 (임시 저장)' : '⏸ 일시 정지 중 (임시 저장)') : `● GPS 기록 중 · 점 ${routePoints.length}개${wakeLockActive ? ' · 화면 유지 중' : ''}`}</p><button type="button" className="pause-mode-button" onClick={() => paused ? resumeWalk(false) : pauseWalk(false)}>{paused ? '▶ 다시 걷기' : '⏸ 잠깐 쉬기'}</button><button type="button" className="pocket-mode-button" onClick={() => setPocketMode(true)}>🌙 주머니 절전 모드</button></div>}</section>{walking && <WalkMap points={routePoints} active={true} title="실시간 산책 경로" />}<section className="simple-summary" aria-label="오늘 요약"><p className="eyebrow">오늘 요약</p><div><article><span>시간</span><b>{formatTime(seconds)}</b></article><article><span>거리</span><b>{km(distance)}</b></article><article><span>칼로리</span><b>{calories.toFixed(1)} kcal</b></article></div></section><section className="simple-recommendations" aria-label="내 주변 추천"><div className="simple-section-head"><div><p className="eyebrow">내 주변 추천</p><h2>가볍게 걸을 곳</h2></div><button onClick={() => { setSimpleMode(false); setCoursesOpen(true) }}>더 찾아보기</button></div>{loading ? <p className="empty">추천을 준비하고 있어요.</p> : simpleRecommendations.length ? <div className="simple-trail-list">{simpleRecommendations.map(trail => <button key={trail.id} className="simple-trail" onClick={() => { setSimpleMode(false); setSelected(trail) }}><span className="history-pin-badge"><PinIcon size={16} /></span><div><b>{trail.name}</b><small>{trail.area} · {trail.distance}</small></div><em>›</em></button>)}</div> : <p className="empty">추천 길을 준비 중이에요. 전체 기능에서 위치를 선택해 주세요.</p>}</section><section className="simple-history" aria-label="최근 기록"><div className="simple-section-head"><div><p className="eyebrow">최근 기록</p><h2>내가 걸은 길</h2></div><button onClick={() => { setSimpleMode(false); setHistoryOpen(true) }}>전체 보기</button></div>{recentWalks.length ? <div className="simple-history-list">{recentWalks.map(walk => <button key={walk.id ?? walk.created_at} onClick={() => { setSimpleMode(false); setHistoryOpen(true); setReplayWalk(walk) }}><span className="history-pin-badge"><RouteIcon size={16} /></span><div><b>{walk.route_name || '현재 위치 산책'}</b><small>{formatWalkDuration(walk.duration_sec)} · {walk.calories.toFixed(1)} kcal</small></div><strong>{km(walk.distance_m)}</strong></button>)}</div> : <p className="empty">첫 산책을 기록하면 여기에 간단히 보여드려요.</p>}</section></section> : <>
    <section className="hero"><div><p className="eyebrow">{profileTheme.heroCopy.eyebrow}</p><h2>당신의 오늘이<br/><em>‘걷기 좋은 날’</em>이기를</h2><p>{profileTheme.heroCopy.desc}</p></div><button type="button" className={`hero-sister-frame ${sisterActive ? 'active' : ''}`} onClick={() => setSisterActive(active => !active)} aria-pressed={sisterActive} aria-label={`${heroSister.name}에게 인사 듣기`} title={`터치해서 ${heroSister.name}의 응원 듣기`}><img src={`${import.meta.env.BASE_URL}sisters/${heroSister.file}`} alt={`${heroSister.name} 산책 친구`} /></button></section>
    {sisterActive && <section className="sister-speech-bubble" role="status" aria-live="polite"><div className="sister-speech-head"><strong>💜 산책 친구 {heroSister.name}</strong><span>{weather.icon} {weather.temperature !== null ? `${Math.round(weather.temperature)}°C` : weather.label}</span><button type="button" className="sister-speech-close" onClick={() => setSisterActive(false)} aria-label="말풍선 닫기">×</button></div><p>{sisterMessage}</p></section>}
    {notice && <div className="notice" role="status"><span>{notice}</span><button type="button" className="notice-close" onClick={() => setNotice('')} aria-label="알림 닫기">×</button></div>}
    <section className="walk-panel" aria-label="나의 걸음 기록"><div className="walk-copy"><p className="eyebrow">오늘의 걷기 기록</p><h2>{walking ? (paused ? '잠시 쉬어가는 중이에요' : '지금, 잘 걷고 있어요') : '지금 위치에서 바로 걸어볼까요?'}</h2><p>{walking ? (paused ? (autoPaused ? '3분간 이동이 없어 자동으로 일시 정지하고 경로를 임시 저장했어요.' : '일시 정지 상태예요. 다시 걸을 때 재개 버튼을 눌러주세요.') : (gpsAvailable ? `실시간 GPS 기록 중 · 위치 점 ${routePoints.length}개 저장됨` : 'GPS 신호를 기다리고 있어요.')) : '아래 시작 버튼을 누르면 걸음·거리·경로 지도가 바로 기록돼요.'}</p>{walking && <div className="recording-tools"><div className={`recording-status ${paused ? 'paused' : gpsAvailable ? 'ready' : 'waiting'}`}><span>{paused ? '⏸' : gpsAvailable ? '●' : '◌'}</span>{paused ? (autoPaused ? '자동 일시 정지 · 임시 저장됨' : '일시 정지 중 · 임시 저장됨') : gpsAvailable ? `GPS 기록 중 · ${routePoints.length}개 지점${wakeLockActive ? ' · 화면 유지 중' : ''}` : 'GPS 연결 대기 중'}</div><button type="button" className="pause-mode-button" onClick={() => paused ? resumeWalk(false) : pauseWalk(false)}>{paused ? '▶ 다시 걷기' : '⏸ 잠깐 쉬기'}</button><button type="button" className="pocket-mode-button" onClick={() => setPocketMode(true)}>🌙 주머니 절전</button></div>}</div><div className="walk-stats"><div><span>경과 시간</span><b>{formatTime(seconds)}</b></div><div><span>경로 거리</span><b>{km(distance)}</b></div><div><span>걸음 수</span><b>{steps.toLocaleString()}걸음</b></div><div><span>예상 소모</span><b>{calories.toFixed(1)} kcal</b></div></div></section>
    {walking && <WalkMap points={routePoints} active={true} title="실시간 산책 경로" />}
    {report && <section className="report"><div className="section-head"><div><p className="eyebrow">오늘의 작은 변화</p><h2>{profile.nickname}님의 산책 리포트</h2></div><button type="button" className="subtle-link" onClick={() => setReport(null)}>닫기</button></div><div className="report-grid"><article><span>🔥</span><p>소모 칼로리</p><strong>{calories} kcal</strong><small>보행 속도·나이대·체중을 반영한 추정치예요</small></article><article><span>✦</span><p>재미있는 비유</p><strong>{funFact.title}</strong><small>{funFact.sub}</small></article><article><span>♥</span><p>건강 응원</p><strong>심혈관 활력 +1</strong><small>{Math.round(report.distance_m)}m를 걸으며 쌓은 오늘의 힘</small></article><article><span>✦</span><p>내일의 나</p><strong>기분 전환 완료</strong><small>꾸준한 걷기는 일상 활력에 도움이 돼요</small></article></div></section>}
    <section className="search-panel" aria-label="내 주변 산책로 찾기">
      <div className="search-panel-head"><div><p className="eyebrow">산책로 찾기</p><label htmlFor="area">어디에서 걸을까요?</label></div><span className="search-badge">{searchSummary}</span></div>
      <div className="location-actions" role="tablist" aria-label="위치 찾기 방식">
        <button className={`locate-button ${locationMode === 'gps' ? 'active' : ''}`} onClick={locateNearby} disabled={locating} role="tab" aria-selected={locationMode === 'gps'}><PinIcon size={16} /><span>{locating ? '현재 위치 확인 중…' : '내 현재 위치로 찾기'}</span></button>
        <button className={`address-button ${locationMode === 'manual' ? 'active' : ''}`} onClick={() => { setLocationMode('manual'); setLocationForm(true) }} role="tab" aria-selected={locationMode === 'manual'}><SearchIcon size={16} /><span>지역명으로 찾기</span></button>
      </div>
      {locationMode === 'manual' && locationForm && <form className="location-fallback location-search-form" onSubmit={submitManualLocation}>
        <label htmlFor="manual-place">지역명 입력</label>
        <div className="search-row"><input id="manual-place" value={placeInput} onChange={event => setPlaceInput(event.target.value)} placeholder="예: 경기, 서울, 부산, 강원, 거제" autoFocus/><button type="submit" disabled={searchingRegion}>{searchingRegion ? '찾는 중…' : '적용'}</button></div>
        <div className="quick-regions" aria-label="주요 지역 빠른 선택">{QUICK_REGIONS.map(region => <button key={region} type="button" className={`region-chip ${activeProvince === region ? 'active' : ''}`} onClick={() => void applyRegionSearch(region)}>{region}</button>)}</div>
      </form>}
      {regionFilterActive && !locationMapOpen && <div className="selected-location" role="status"><span className="selected-pin-badge"><PinIcon size={17} /></span><div><b>{locationCalibrated ? '보정된 내 위치' : '선택한 위치'}</b><strong>{activeRegionLabel || activeProvince}</strong></div><button type="button" className="reopen-map-button" onClick={() => { setLocationMapOpen(true); setEditingLocation(false) }}>지도 보기 · 위치 수정</button><button type="button" className="clear-location-button" onClick={clearLocationSelection} aria-label="선택한 위치 지우기">×</button></div>}
      {locationMapOpen && <LocationPickerMap position={mapPosition} label={activeRegionLabel || activeProvince || '현재 위치'} zoom={mapZoom} editing={editingLocation} applying={applyingLocation} onStartEdit={() => setEditingLocation(true)} onCancelEdit={() => setEditingLocation(false)} onApplyPosition={coord => void applyCalibratedPosition(coord)} onClose={() => { setEditingLocation(false); setLocationMapOpen(false) }} />}
      <div className="course-search"><div className="search-row"><input id="area" value={query} onChange={event => { const next = event.target.value; setQuery(next); if (next.trim()) { setCoursesOpen(true); setTrailsOpen(true) } }} placeholder="코스·길 이름으로 더 찾아보기 (예: 남파랑, 해파랑, 숲길)" aria-label="코스 또는 길 이름 검색"/>{(query || regionFilterActive) && <button type="button" onClick={clearLocationSelection}>초기화</button>}</div></div>
    </section>
    <section className={`accordion-section history-panel ${historyOpen ? 'open' : ''}`} aria-label="기록한 산책 경로"><button type="button" className="accordion-toggle" onClick={() => setHistoryOpen(open => !open)} aria-expanded={historyOpen}><div className="accordion-title"><span className="accordion-icon" aria-hidden="true"><RouteIcon /></span><div><p className="eyebrow">지난 산책 복기</p><h2>기록한 산책 경로</h2></div></div><div className="accordion-meta"><span>{selectionMode ? `${selectedWalkIds.length}개 선택` : `${savedWalks.length}개`}</span><em aria-hidden="true">{historyOpen ? '접기 ▲' : '펼쳐 보기 ▼'}</em></div></button>{historyOpen && <div className="accordion-body"><div className="history-subbar"><p className="history-help">카드를 누르면 경로 지도가 열리고, <b>길게 누르면</b> 이름 수정·삭제할 수 있어요.</p>{selectionMode && <div className="history-actions" role="toolbar" aria-label="선택한 기록 관리"><button onClick={exitSelectionMode}>취소</button><button className="edit-walk" onClick={openRename} disabled={selectedWalkIds.length !== 1} aria-label="선택한 산책 이름 수정">✎ <span>이름 수정</span></button><button className="delete-walk" onClick={deleteSelectedWalks} disabled={!selectedWalkIds.length} aria-label="선택한 산책 기록 삭제">⌫ <span>삭제</span></button></div>}</div>{savedWalks.length ? <div className="history-list">{savedWalks.map(walk => { const isSelected = Boolean(walk.id && selectedWalkIds.includes(walk.id)); return <article className={`walk-history-card ${isSelected ? 'selected' : ''}`} key={walk.id ?? walk.created_at}><button className="history-item" onClick={() => handleHistoryCardClick(walk)} onContextMenu={event => { event.preventDefault(); enterSelectionMode(walk) }} onPointerDown={() => beginLongPress(walk)} onPointerUp={cancelLongPress} onPointerCancel={cancelLongPress} onPointerLeave={cancelLongPress} aria-pressed={selectionMode ? isSelected : undefined} aria-expanded={!selectionMode && replayWalk?.id === walk.id}>{selectionMode && <span className="selection-mark" aria-hidden="true">{isSelected ? '✓' : ''}</span>}<span className="history-pin-badge" aria-hidden="true"><RouteIcon size={18} /></span><div><b>{walk.route_name || '현재 위치 산책'}</b><small>{walk.created_at ? new Date(walk.created_at).toLocaleDateString('ko-KR') : '방금 저장됨'} · {formatWalkDuration(walk.duration_sec)} · {walk.calories.toFixed(1)} kcal</small><p className="walk-wit">{walkWit(walk)}</p></div><strong>{km(walk.distance_m)}</strong>{!selectionMode && <em>{replayWalk?.id === walk.id ? '접기 ▲' : '경로 보기 ›'}</em>}</button>{!selectionMode && replayWalk?.id === walk.id && <div className="history-map-wrap"><WalkMap points={walk.route_points} active={false} title={`${walk.route_name || '현재 위치 산책'} 경로`} /></div>}</article> })}</div> : <div className="history-empty"><span className="history-pin-badge" aria-hidden="true"><RouteIcon size={20} /></span><div><b>아직 기록된 산책이 없어요</b><p>걷기를 마치면 지역과 걸은 거리가 여기에 카드로 쌓여요.</p></div></div>}</div>}</section>
    <section className={`accordion-section ${coursesOpen ? 'open' : ''}`} aria-label="가볍게 떠나기 좋은 추천 코스"><button type="button" className="accordion-toggle" onClick={() => setCoursesOpen(open => !open)} aria-expanded={coursesOpen}><div className="accordion-title"><span className="accordion-icon" aria-hidden="true"><LeafIcon /></span><div><p className="eyebrow">두루누비 걷기 코스</p><h2>{query ? `'${query}' 추천 코스` : regionFilterActive ? `${activeRegionLabel || activeProvince} 추천 코스` : '가볍게 떠나기 좋은 추천 코스'}</h2></div></div><div className="accordion-meta"><span>{visibleCourseTrails.length}곳</span><em aria-hidden="true">{coursesOpen ? '접기 ▲' : '펼쳐 보기 ▼'}</em></div></button>{coursesOpen && <div className="accordion-body">{regionFilterActive && <p className="location-result"><b>{activeRegionLabel || activeProvince}</b>{activeProvince && activeRegionLabel !== activeProvince ? ` (${activeProvince} 권역 포함)` : ''} 기준으로 가까운 순으로 보여드려요.</p>}<div className="trail-grid">{loading ? <p className="empty">걷기 코스 정보를 준비하고 있어요.</p> : displayedCourseTrails.length ? displayedCourseTrails.map(trail => <article className="trail-card" key={trail.id} onClick={() => setSelected(trail)}><div className="card-top"><span>{trail.data_status === 'example' ? '예시 코스' : trail.area}</span><button onClick={event => { event.stopPropagation(); setSelected(trail) }} aria-label={`${trail.name} 상세 보기`}>↗</button></div><h3>{trail.name}</h3><p className="trail-desc">{trail.description}</p><div className="metrics"><b>{trail.distance}</b><span>{trail.minutes ? `약 ${Math.floor(trail.minutes / 60)}시간 ${trail.minutes % 60}분` : trail.duration_text || '시간 준비 중'}</span></div><div className="tags">{trail.features.map(feature => <i key={feature}>#{feature}</i>)}</div></article>) : <p className="empty">일치하는 두루누비 코스가 없어요. 다른 지역명이나 코스명으로 찾아보세요.</p>}</div>{visibleCourseTrails.length > displayedCourseTrails.length && <button type="button" className="load-more-button" onClick={() => setCourseLimit(limit => limit + 12)}>코스 더 보기 ({displayedCourseTrails.length} / {visibleCourseTrails.length}곳)</button>}</div>}</section>
    <section className={`accordion-section ${trailsOpen ? 'open' : ''}`} aria-label="대표 산책로와 둘레길"><button type="button" className="accordion-toggle" onClick={() => setTrailsOpen(open => !open)} aria-expanded={trailsOpen}><div className="accordion-title"><span className="accordion-icon" aria-hidden="true"><CompassIcon /></span><div><p className="eyebrow">{recommendationBasis}</p><h2>{regionFilterActive ? `${activeRegionLabel || activeProvince} 산책로` : nearbyLocation ? '내 위치와 가까운 산책로' : '대표 산책로와 둘레길'}</h2></div></div><div className="accordion-meta"><span>{filtered.length}곳</span><em aria-hidden="true">{trailsOpen ? '접기 ▲' : '펼쳐 보기 ▼'}</em></div></button>{trailsOpen && <div className="accordion-body"><div className="trail-grid">{loading ? <p className="empty">산책로 정보를 준비하고 있어요.</p> : filtered.length ? filtered.map(trail => <article className="trail-card" key={trail.id} onClick={() => setSelected(trail)}><div className="card-top"><span>{trail.nearbyDistance !== undefined ? `내 위치에서 ${trail.nearbyDistance < 1000 ? `${Math.round(trail.nearbyDistance)}m` : `${(trail.nearbyDistance / 1000).toFixed(1)}km`}` : trail.data_source || (trail.route_no ? `${trail.route_no}코스` : trail.area)}</span><button onClick={event => { event.stopPropagation(); setSelected(trail) }} aria-label={`${trail.name} 상세 보기`}>↗</button></div><h3>{trail.name}</h3><p className="trail-desc">{trail.description}</p><div className="metrics"><b>{trail.distance}</b><span>{trail.duration_text || (trail.minutes ? `약 ${Math.floor(trail.minutes / 60)}시간 ${trail.minutes % 60}분` : '상세 정보 보기')}</span></div><div className="tags">{trail.features.map(feature => <i key={feature}>#{feature}</i>)}</div></article>) : <p className="empty">일치하는 산책로 정보가 없어요. 출발지·도착지 또는 산 이름으로 다시 찾아보세요.</p>}</div></div>}</section>
    </>}</main>{!simpleMode && <div className="walk-fixed-bar"><div className="fixed-actions">{walking && <button type="button" className={`pause-dock-button ${paused ? 'paused' : ''}`} onClick={() => paused ? resumeWalk(false) : pauseWalk(false)} aria-label={paused ? '산책 다시 걷기' : '산책 일시 정지'}>{paused ? '▶' : '⏸'}<small>{paused ? '재개' : '휴식'}</small></button>}{walking && <button type="button" className="pocket-dock-button" onClick={() => setPocketMode(true)} aria-label="주머니 절전 모드 켜기">🌙<small>절전</small></button>}<button className={`scroll-toggle ${letterOpen ? 'open' : ''}`} onClick={() => setLetterOpen(value => !value)} aria-expanded={letterOpen} aria-controls="walking-letter" aria-label={letterOpen ? '오늘의 응원 접기' : '오늘의 응원 펼치기'}><LetterIcon /><small>응원</small></button><button className={`walk-button ${walking ? 'stop' : ''}`} onClick={walking ? stopWalk : startWalk}>{walking ? '오늘의 걷기 종료' : '지금 위치에서 걷기 시작'} <span>{walking ? '■' : '▶'}</span></button></div></div>}{walking && pocketMode && <div className="pocket-overlay" role="dialog" aria-modal="true" aria-label="주머니 절전 모드"><div className="pocket-overlay-inner"><span className="pocket-moon" aria-hidden="true">🌙</span><p className="pocket-title">주머니 절전 모드</p><strong className="pocket-metrics">{formatTime(seconds)} · {km(distance)}</strong><p className="pocket-desc">화면 꺼짐을 막고 GPS를 계속 기록하고 있어요.<br/>주머니에 넣어도 오터치되지 않아요.</p><button type="button" className={`pocket-unlock-button ${pocketUnlockHint ? 'armed' : ''}`} onClick={handlePocketUnlockTap}>{pocketUnlockHint ? '한 번 더 누르면 화면이 켜져요' : '절전 모드 해제 (두 번 터치)'}</button></div></div>}{letterOpen && <div className="letter-popover" id="walking-letter"><section className="walking-letter" aria-label="오늘의 응원"><button className="letter-close" onClick={() => setLetterOpen(false)} aria-label="오늘의 응원 접기">×</button><p className="eyebrow">오늘의 한 걸음</p><h2>작은 점들이 모여<br/>건강한 내일이 됩니다.</h2><div className="letter-copy"><p>우리는 운동이 필요하다는 걸 알면서도, ‘운동’이라는 단어 앞에서 지레 겁부터 먹곤 해요. 하지만 진짜 변화는 거창한 결심이 아니라 지금 내딛는 가벼운 한 걸음에서 시작됩니다.</p><p>집 앞 골목길도, 퇴근길 한 정거장 일찍 내려 걷는 그 길도 충분해요. 지도 위에 찍히는 작은 점 하나하나가 어제보다 단단한 오늘과 건강한 내일을 만들어 줄 테니까요.</p></div><p className="letter-signature">거창한 운동 대신, 오늘도 가볍게 한 걸음.<br/><strong>당신의 모든 발걸음을 응원합니다.</strong></p><small>— 꽃을줄방자</small></section></div>}{renameTarget && <div className="modal-backdrop" onClick={() => setRenameTarget(null)}><form className="profile-sheet rename-sheet" onSubmit={saveWalkName} onClick={event => event.stopPropagation()}><button type="button" className="close" onClick={() => setRenameTarget(null)}>×</button><p className="eyebrow">기록 이름 바꾸기</p><h2>어디를 걸었나요?</h2><label htmlFor="walk-name">산책 이름<input id="walk-name" value={renameValue} onChange={event => setRenameValue(event.target.value)} maxLength={60} autoFocus placeholder="예: 우리동네길"/></label><p className="hint">카드에는 새 이름과 걸은 거리만 간단히 표시돼요.</p><button className="walk-button save" type="submit">이름 저장하기</button></form></div>}{selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><section className="detail-sheet" onClick={event => event.stopPropagation()}><button className="close" onClick={() => setSelected(null)}>×</button><p className="eyebrow">{selected.data_source || '걷기 길 정보'}</p><h2>{selected.name}</h2><p>{selected.description}</p><div className="detail-facts"><span>📍 {selected.area}</span><span>↔ {selected.distance}</span>{selected.minutes ? <span>◷ 약 {Math.floor(selected.minutes / 60)}시간 {selected.minutes % 60}분</span> : <span>◷ 세부 코스 정보 확인 필요</span>}{selected.updated_at && <span>↻ {selected.updated_at.slice(0, 8)}</span>}</div><p className="hint">{selected.data_source === '산림청 실시간 둘레길' ? '산림청 실시간 둘레길 정보에서 제공하는 거리·예상 시간·구간을 표시하고 있어요.' : selected.data_source === '두루누비 걷기 코스' ? '두루누비 실제 걷기 코스 정보를 표시하고 있어요.' : '현재 연결된 데이터는 대표 길 목록이에요. 세부 코스 거리와 출발지는 두루누비에서 이어지는 상세 데이터가 추가되면 함께 표시할 수 있어요.'}</p>{selected.source_url && selected.data_source === '두루누비 걷기 코스' && <a className="course-download" href={selected.source_url} target="_blank" rel="noreferrer">코스 경로 파일 안내 보기 ↗</a>}</section></div>}{resumeCandidate && <div className="modal-backdrop" onClick={() => setResumeCandidate(null)}><section className="profile-sheet resume-sheet" onClick={event => event.stopPropagation()}><button type="button" className="close" onClick={() => setResumeCandidate(null)}>×</button><p className="eyebrow">스마트 이어 걷기</p><h2>방금 전 산책이 멈춘 곳 근처네요!</h2><p className="resume-desc">이전 기록에 이어 걸을까요?</p><div className="resume-summary"><span>↔ {km(resumeCandidate.distance_m)}</span><span>◷ {formatWalkDuration(resumeCandidate.duration_sec)}</span><span>☕ {Math.max(1, Math.round((Date.now() - resumeCandidate.paused_at) / 60000))}분 전 멈춤</span></div><div className="resume-actions"><button type="button" className="resume-confirm" onClick={() => confirmResumeWalk(resumeCandidate)}>네, 이어 걷기</button><button type="button" className="resume-fresh" onClick={beginFreshWalk}>아니요, 새로 시작</button></div></section></div>}{profileOpen && <div className="modal-backdrop" onClick={closeProfileModal}><form className="profile-sheet" onSubmit={event => { event.preventDefault(); void saveProfile() }} onClick={event => event.stopPropagation()}><div className="profile-sheet-top-actions"><button type="submit" className="profile-top-save">저장</button><button type="button" className="close" onClick={closeProfileModal}>×</button></div><p className="eyebrow">나를 알려 주세요</p><h2>산책 프로필</h2><label>닉네임<input value={profile.nickname} onChange={event => setProfile({ ...profile, nickname: event.target.value })}/></label><label>산책 친구 호칭<select value={sisterHonorific} onChange={event => setSisterHonorific(event.target.value as SisterHonorific)}><option value="자동">자동 추천 ({getSisterCallName(profile, '자동')})</option><option value="오빠">{(profile.nickname || '산책 친구').trim()} 오빠</option><option value="언니">{(profile.nickname || '산책 친구').trim()} 언니</option><option value="님">{(profile.nickname || '산책 친구').trim()}님</option></select></label><div className="two-col"><label>나이대<select value={profile.age_group} onChange={event => setProfile({ ...profile, age_group: event.target.value })}>{['10대','20대','30대','40대','50대','60대+'].map(value => <option key={value}>{value}</option>)}</select></label><label>성별<select value={profile.gender} onChange={event => setProfile({ ...profile, gender: event.target.value })}>{['선택 안 함','여성','남성'].map(value => <option key={value}>{value}</option>)}</select></label></div><div className="two-col"><label>신체 특징<select value={normalizeBodyType(profile.body_type)} onChange={event => setProfile({ ...profile, body_type: event.target.value })}>{BODY_TYPES.map(value => <option key={value}>{value}</option>)}</select></label><label>체중(kg)<input type="number" min="30" max="200" value={profile.weight_kg} onChange={event => setProfile({ ...profile, weight_kg: Number(event.target.value) })}/></label></div><div className="calorie-preview" role="status"><p className="eyebrow">내 맞춤 화면 & 예상 소모량</p><strong>{profileTheme.themeLabel}</strong><small>보통 걸음(시속 4.5km) 기준 · 30분 약 <b>{previewHalfHourKcal.toFixed(0)} kcal</b> · 1시간 약 <b>{previewOneHourKcal.toFixed(0)} kcal</b></small></div><button className="save" type="submit">프로필 저장하기</button></form></div>}</div>
}
