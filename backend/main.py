import html
import json
import math
import os
import re
import sqlite3
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Optional
from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.environ.get("APP_DB_PATH", os.path.join(BASE_DIR, "data", "app.db"))
def get_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn
def route_row(index: int, name: str, intro: str, description: str, kind: str = "걷기"):
    now = "2026-12-04 09:00:00"
    return (
        "00", "0000", "정상", "예시 데이터", "20", "1", "16", "길 목록", "길 정보",
        now, now, f"MOCK-{index:03d}", name, intro, description, kind,
    )
MOCK_FOREST_TRAILS = [
    ("00", "0000", "정상", "예시 데이터", "18", "1", "18", "둘레길 목록", "둘레길 정보", "도봉산역", "도봉산역에서 시작해 숲길과 마을길을 잇는 가벼운 둘레길 예시 코스입니다.", "북한산과 도봉산 자락의 풍경을 따라 걸을 수 있도록 구성한 예시 안내입니다.", "5.2km", "", "", "105분", "MOCK-FOREST-001", "숲길", "도봉산역", "우이령 입구"),
    ("00", "0000", "정상", "예시 데이터", "18", "1", "18", "둘레길 목록", "둘레길 정보", "북한산 둘레길", "계곡과 숲 그늘을 따라 천천히 걸을 수 있는 예시 코스입니다.", "완만한 산책 구간을 중심으로 처음 걷는 날에도 부담 없이 즐길 수 있도록 안내합니다.", "4.1km", "", "", "80분", "MOCK-FOREST-002", "숲길", "우이동", "정릉"),
    ("00", "0000", "정상", "예시 데이터", "18", "1", "18", "둘레길 목록", "둘레길 정보", "지리산 둘레길", "마을과 들길 사이를 걸으며 계절 풍경을 만나는 예시 코스입니다.", "여유롭게 걷기 좋은 완만한 길과 쉼터를 포함한 예시 안내입니다.", "6.8km", "", "", "130분", "MOCK-FOREST-003", "마을길", "인월", "금계"),
    ("00", "0000", "정상", "예시 데이터", "18", "1", "18", "둘레길 목록", "둘레길 정보", "대관령 숲길", "침엽수 숲의 공기를 느끼며 걷는 예시 산림 산책 코스입니다.", "완만한 숲길을 중심으로 구성한 예시 둘레길 안내입니다.", "3.7km", "", "", "75분", "MOCK-FOREST-004", "숲길", "대관령면", "옛길 쉼터"),
    ("00", "0000", "정상", "예시 데이터", "18", "1", "18", "둘레길 목록", "둘레길 정보", "제주 곶자왈 길", "울창한 상록수림 사이를 걷는 예시 숲길입니다.", "나무 그늘과 자연의 소리를 즐기며 천천히 걸을 수 있는 예시 안내입니다.", "2.9km", "", "", "60분", "MOCK-FOREST-005", "숲길", "조천읍", "곶자왈 입구"),
]
MOCK_COURSES = [
    ("00", "0000", "정상", "예시 데이터", "18", "코스 목록", "코스 정보", "20261204090000", "가벼운 산책을 원하는 분에게", "", "강변 풍경을 따라 천천히 걷는 예시 코스입니다.", "MOCK-COURSE-001", "MOCK-COURSE-001", "여의도 물빛 산책 코스", "4.8km", "1시간 15분", "20261204090000", "서울 영등포구", "DNWW", "", "초급", "도보", "평탄한 강변 보행로를 따라 걷는 예시 코스입니다.", "18", "1"),
    ("00", "0000", "정상", "예시 데이터", "18", "코스 목록", "코스 정보", "20261204090000", "숲 그늘에서 쉬어가는 길", "", "도심 숲과 잔디마당을 지나는 예시 코스입니다.", "MOCK-COURSE-002", "MOCK-COURSE-002", "북서울 숲길 한바퀴", "3.6km", "55분", "20261204090000", "서울 강북구", "DNWW", "", "초급", "도보", "가벼운 오르막과 산책 구간이 어우러진 예시 코스입니다.", "18", "1"),
    ("00", "0000", "정상", "예시 데이터", "18", "코스 목록", "코스 정보", "20261204090000", "호수와 정원을 함께 만나는 길", "", "호수 주변을 여유롭게 둘러보는 예시 코스입니다.", "MOCK-COURSE-003", "MOCK-COURSE-003", "서울숲 호수 정원 코스", "2.9km", "45분", "20261204090000", "서울 성동구", "DNWW", "", "초급", "도보", "평지 위주로 구성한 짧고 편안한 예시 코스입니다.", "18", "1"),
    ("00", "0000", "정상", "예시 데이터", "18", "코스 목록", "코스 정보", "20261204090000", "바람을 따라 걷는 물가 길", "", "하천과 공원 구간을 잇는 예시 코스입니다.", "MOCK-COURSE-004", "MOCK-COURSE-004", "안양천 느린 걸음 코스", "5.2km", "1시간 20분", "20261204090000", "서울 구로구", "DNWW", "", "초급", "도보", "물가 풍경과 데크 구간을 함께 즐기는 예시 코스입니다.", "18", "1"),
    ("00", "0000", "정상", "예시 데이터", "18", "코스 목록", "코스 정보", "20261204090000", "바다와 숲을 함께 걷는 길", "", "해안 풍경을 가까이에서 만나는 예시 코스입니다.", "MOCK-COURSE-005", "MOCK-COURSE-005", "해안 바람길 산책 코스", "6.1km", "1시간 35분", "20261204090000", "강원 강릉시", "DNWW", "", "보통", "도보", "해안 데크와 완만한 숲길을 포함한 예시 코스입니다.", "18", "1"),
]
MOCK_ROUTES = [
    route_row(1, "한강 여의도 물빛길", "강바람을 따라 걷는 편안한 산책", "평탄한 강변 보행로를 따라 천천히 걸을 수 있는 예시 길입니다. 약 4.8km · 75분", "걷기"),
    route_row(2, "북서울 숲길", "나무 그늘 아래 이어지는 일상 산책", "숲과 잔디마당을 지나는 예시 길입니다. 약 3.6km · 55분", "걷기"),
    route_row(3, "서울숲 호수길", "호수와 정원을 함께 만나는 길", "완만한 공원 산책로로 구성한 예시 길입니다. 약 2.9km · 45분", "걷기"),
    route_row(4, "안양천 느린길", "물가 풍경을 바라보며 걷는 길", "자전거길과 분리된 보행 구간을 중심으로 한 예시 길입니다. 약 5.2km · 80분", "걷기"),
    route_row(5, "월드컵공원 억새길", "넓은 하늘과 초록을 만나는 산책", "공원 언덕과 평지 구간이 섞인 예시 길입니다. 약 4.1km · 70분", "걷기"),
    route_row(6, "올림픽공원 문화길", "조각과 나무 사이를 걷는 오후", "공원 안의 넓은 보행로를 잇는 예시 길입니다. 약 3.8km · 60분", "걷기"),
    route_row(7, "성북천 골목길", "동네 물길을 따라 걷는 가벼운 코스", "도심 하천과 생활 골목을 잇는 예시 길입니다. 약 2.5km · 40분", "걷기"),
    route_row(8, "남산 순환산책길", "도심 전망과 숲을 함께 즐기는 길", "완만한 오르막을 포함한 예시 숲길입니다. 약 4.6km · 90분", "걷기"),
    route_row(9, "청계천 저녁길", "도심 불빛 아래 걷기 좋은 길", "하천 산책로를 따라 걷는 예시 야간 코스입니다. 약 3.1km · 50분", "걷기"),
    route_row(10, "중랑천 바람길", "자전거 소리와 강바람이 어우러지는 길", "긴 직선 구간을 편안하게 걷는 예시 길입니다. 약 6.0km · 95분", "걷기"),
    route_row(11, "관악산 초입 숲길", "가까운 숲으로 떠나는 가벼운 오르막", "등산로 초입의 흙길을 포함한 예시 길입니다. 약 3.3km · 70분", "걷기"),
    route_row(12, "응봉산 전망길", "짧지만 시원한 전망을 만나는 길", "계단과 완만한 길이 섞인 예시 산책 코스입니다. 약 2.2km · 50분", "걷기"),
    route_row(13, "선유도 정원길", "섬 정원을 천천히 둘러보는 산책", "정원과 강변 풍경을 잇는 예시 길입니다. 약 2.7km · 45분", "걷기"),
    route_row(14, "불광천 산책길", "물소리를 따라 걷는 퇴근길", "주거지 가까이에서 즐기는 예시 하천길입니다. 약 4.0km · 65분", "걷기"),
    route_row(15, "경의선 숲길", "철길의 기억을 따라 걷는 도심 산책", "카페 거리와 녹지를 잇는 예시 길입니다. 약 3.4km · 55분", "걷기"),
    route_row(16, "양재천 데크길", "물가 데크 위를 천천히 걷는 길", "평지와 데크 구간을 포함한 예시 산책로입니다. 약 4.4km · 70분", "걷기"),
]
def init_db():
    with get_db() as conn:
        conn.execute("""CREATE TABLE IF NOT EXISTS profile (id INTEGER PRIMARY KEY CHECK (id = 1), nickname TEXT NOT NULL, age_group TEXT NOT NULL, gender TEXT NOT NULL, body_type TEXT NOT NULL, weight_kg REAL NOT NULL, updated_at TEXT NOT NULL)""")
        conn.execute("""CREATE TABLE IF NOT EXISTS device_profiles (device_id TEXT PRIMARY KEY, nickname TEXT NOT NULL, age_group TEXT NOT NULL, gender TEXT NOT NULL, body_type TEXT NOT NULL, weight_kg REAL NOT NULL, updated_at TEXT NOT NULL)""")
        conn.execute("""CREATE TABLE IF NOT EXISTS walks (id INTEGER PRIMARY KEY AUTOINCREMENT, route_name TEXT, distance_m REAL NOT NULL, steps INTEGER NOT NULL, duration_sec INTEGER NOT NULL, calories REAL NOT NULL, route_points TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL)""")
        columns = {row["name"] for row in conn.execute("PRAGMA table_info(walks)").fetchall()}
        if "route_points" not in columns:
            conn.execute("ALTER TABLE walks ADD COLUMN route_points TEXT NOT NULL DEFAULT '[]'")
        if "device_id" not in columns:
            conn.execute("ALTER TABLE walks ADD COLUMN device_id TEXT NOT NULL DEFAULT ''")
        conn.execute("""CREATE TABLE IF NOT EXISTS access_url (id INTEGER PRIMARY KEY CHECK (id = 1), url TEXT NOT NULL, updated_at TEXT NOT NULL)""")
        conn.execute("""CREATE TABLE IF NOT EXISTS dfp_d7e83b8f (
            header TEXT, resultCode TEXT, resultMsg TEXT, body TEXT, numOfRows TEXT, pageNo TEXT,
            totalCount TEXT, items TEXT, item TEXT, createdtime TEXT, modifiedtime TEXT, routeIdx TEXT,
            themeNm TEXT, linemsg TEXT, themedescs TEXT, brdDiv TEXT
        )""")
        count = conn.execute("SELECT COUNT(*) AS count FROM dfp_d7e83b8f").fetchone()["count"]
        seed_path = os.path.join(BASE_DIR, "backend", "seed_trails.json")
        seed_data = None
        if os.path.exists(seed_path):
            try:
                with open(seed_path, "r", encoding="utf-8") as f:
                    seed_data = json.load(f)
            except Exception:
                seed_data = None
        def insert_seed_rows(table_name: str, rows: list[dict]):
            valid_cols = {r["name"] for r in conn.execute(f"PRAGMA table_info({table_name})").fetchall()}
            cols = [c for c in rows[0].keys() if c in valid_cols]
            conn.executemany(
                f"INSERT INTO {table_name} ({','.join(cols)}) VALUES ({','.join(['?'] * len(cols))})",
                [tuple(item.get(c) for c in cols) for item in rows],
            )
        if count == 0:
            if seed_data and seed_data.get("routes"):
                insert_seed_rows("dfp_d7e83b8f", seed_data["routes"])
            else:
                conn.executemany(
                    """INSERT INTO dfp_d7e83b8f (header,resultCode,resultMsg,body,numOfRows,pageNo,totalCount,items,item,createdtime,modifiedtime,routeIdx,themeNm,linemsg,themedescs,brdDiv)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    MOCK_ROUTES,
                )
        conn.execute("""CREATE TABLE IF NOT EXISTS dfp_ce135e80 (
            header TEXT, resultCode TEXT, resultMsg TEXT, body TEXT, totalCount TEXT, pageNo TEXT,
            numOfRows TEXT, items TEXT, item TEXT, dullegilvia TEXT, dullegilintro TEXT,
            dullegildetailintro TEXT, dullegildistance TEXT, dullegilgpx TEXT, dullegilshp TEXT,
            dullegiltime TEXT, dullegilid TEXT, dullegilgbn TEXT, dullegilsections TEXT, dullegilsectione TEXT
        )""")
        forest_count = conn.execute("SELECT COUNT(*) AS count FROM dfp_ce135e80").fetchone()["count"]
        if forest_count == 0:
            if seed_data and seed_data.get("forest"):
                insert_seed_rows("dfp_ce135e80", seed_data["forest"])
            else:
                conn.executemany(
                    """INSERT INTO dfp_ce135e80 (header,resultCode,resultMsg,body,totalCount,pageNo,numOfRows,items,item,dullegilvia,dullegilintro,dullegildetailintro,dullegildistance,dullegilgpx,dullegilshp,dullegiltime,dullegilid,dullegilgbn,dullegilsections,dullegilsectione)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    MOCK_FOREST_TRAILS,
                )
        conn.execute("""CREATE TABLE IF NOT EXISTS dfp_ee906bd7 (
            header TEXT, resultCode TEXT, resultMsg TEXT, body TEXT, totalCount TEXT, items TEXT, item TEXT,
            createdtime TEXT, travelerinfo TEXT, crsTourInfo TEXT, crsSummary TEXT, routeIdx TEXT, crsIdx TEXT,
            crsKorNm TEXT, crsDstnc TEXT, crsTotlRqrmHour TEXT, modifiedtime TEXT, sigun TEXT, brdDiv TEXT,
            gpxpath TEXT, crsLevel TEXT, crsCycle TEXT, crsContents TEXT, numOfRows TEXT, pageNo TEXT
        )""")
        course_count = conn.execute("SELECT COUNT(*) AS count FROM dfp_ee906bd7").fetchone()["count"]
        if course_count == 0:
            if seed_data and seed_data.get("courses"):
                insert_seed_rows("dfp_ee906bd7", seed_data["courses"])
            else:
                conn.executemany(
                    """INSERT INTO dfp_ee906bd7 (header,resultCode,resultMsg,body,totalCount,items,item,createdtime,travelerinfo,crsTourInfo,crsSummary,routeIdx,crsIdx,crsKorNm,crsDstnc,crsTotlRqrmHour,modifiedtime,sigun,brdDiv,gpxpath,crsLevel,crsCycle,crsContents,numOfRows,pageNo)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    MOCK_COURSES,
                )
app = FastAPI()
init_db()
class AccessUrl(BaseModel):
    url: str = Field(min_length=1, max_length=2048)
class Profile(BaseModel):
    nickname: str = Field(min_length=1, max_length=20)
    age_group: str
    gender: str
    body_type: str
    weight_kg: float = Field(ge=30, le=200)
class RoutePoint(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy: float = Field(ge=0, le=10000)
    recorded_at: str
    rest_minutes: Optional[int] = Field(default=None, ge=0, le=1440)
class Walk(BaseModel):
    route_name: Optional[str] = None
    distance_m: float = Field(ge=0)
    steps: int = Field(ge=0)
    duration_sec: int = Field(ge=1)
    calories: float = Field(ge=0)
    route_points: list[RoutePoint] = Field(default_factory=list, max_length=2000)
class WalkNameUpdate(BaseModel):
    route_name: str = Field(min_length=1, max_length=60)
def serialize_walk(row):
    item = dict(row)
    try:
        item["route_points"] = json.loads(item.get("route_points") or "[]")
    except json.JSONDecodeError:
        item["route_points"] = []
    return item
def clean_description(value: Optional[str]):
    text = html.unescape(value or "")
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip(" '\t")
    return text or "두루누비 걷기여행길 정보입니다."
def route_kind(value: Optional[str]):
    return "걷기여행길" if value == "DNWW" else (value or "걷기")
def trail_from_route(row, index: int):
    description = clean_description(row["themedescs"])
    intro = (row["linemsg"] or "두루누비 추천 길").strip()
    features = ["두루누비", route_kind(row["brdDiv"])]
    for word, label in (("바다", "바다길"), ("해안", "해안길"), ("숲", "숲길"), ("산악", "산길"), ("평야", "들길"), ("마을", "마을길"), ("갯벌", "갯벌"), ("DMZ", "평화길")):
        if word in f"{intro} {description}" and label not in features:
            features.append(label)
    return {
        "id": f"durunubi-{index + 1}",
        "route_no": index + 1,
        "name": row["themeNm"] or "이름 없는 길",
        "area": intro,
        "distance": "대표 길 정보",
        "minutes": 0,
        "features": features[:4],
        "description": description,
        "route_idx": row["routeIdx"],
        "data_status": "example" if str(row["routeIdx"] or "").startswith("MOCK-") else "live",
        "data_source": "두루누비 걷기여행길",
        "updated_at": row["modifiedtime"] or row["createdtime"],
    }
def course_from_row(row, index: int):
    summary = clean_description(row["crsSummary"])
    contents = clean_description(row["crsContents"])
    level = (row["crsLevel"] or "").strip()
    cycle = (row["crsCycle"] or "도보").strip()
    duration = (row["crsTotlRqrmHour"] or "").strip()
    try:
        minutes = int(float(duration))
    except ValueError:
        minutes = 0
    distance = (row["crsDstnc"] or "").strip()
    if distance and re.fullmatch(r"\d+(?:\.\d+)?", distance):
        distance = f"{distance}km"
    return {
        "id": f"course-{row['crsIdx'] or index + 1}",
        "route_no": index + 1,
        "name": (row["crsKorNm"] or "이름 없는 걷기 코스").strip(),
        "area": (row["sigun"] or "지역 정보 준비 중").strip(),
        "distance": distance or "거리 정보 준비 중",
        "minutes": minutes,
        "features": ["두루누비 코스", f"난이도 {level}" if level else "난이도 정보 준비 중", cycle][:4],
        "description": contents if contents != "두루누비 걷기여행길 정보입니다." else summary,
        "route_idx": row["crsIdx"] or row["routeIdx"],
        "data_status": "example" if str(row["crsIdx"] or "").startswith("MOCK-") else "live",
        "data_source": "두루누비 걷기 코스",
        "updated_at": row["modifiedtime"] or row["createdtime"],
        "duration_text": duration,
        "source_url": (row["gpxpath"] or "").strip() or None,
    }
def forest_trail_from_row(row, index: int):
    intro = clean_description(row["dullegilintro"])
    detail = clean_description(row["dullegildetailintro"])
    distance = (row["dullegildistance"] or "거리 정보 준비 중").strip()
    time_text = (row["dullegiltime"] or "").strip()
    minutes_match = re.search(r"(\d+)", time_text)
    features = ["산림청", (row["dullegilgbn"] or "둘레길").strip()]
    for word, label in (("숲", "숲길"), ("계곡", "계곡길"), ("마을", "마을길"), ("들", "들길"), ("완만", "완만한 길")):
        if word in f"{intro} {detail}" and label not in features:
            features.append(label)
    return {
        "id": f"forest-{index + 1}",
        "route_no": index + 1,
        "name": row["dullegilvia"] or "이름 없는 둘레길",
        "area": f"{row['dullegilsections'] or '출발지 정보 준비 중'} ~ {row['dullegilsectione'] or '도착지 정보 준비 중'}",
        "distance": distance,
        "minutes": int(minutes_match.group(1)) if minutes_match else 0,
        "features": [feature for feature in features if feature][:4],
        "description": detail if detail != "두루누비 걷기여행길 정보입니다." else intro,
        "route_idx": row["dullegilid"],
        "data_status": "example" if str(row["dullegilid"] or "").startswith("MOCK-") else "live",
        "data_source": "산림청 숲서비스 및 둘레길",
        "updated_at": None,
    }
@app.get("/api/health")
def health():
    return {"ok": True}
@app.get("/api/durunubi-routes")
def list_durunubi_routes(limit: int = Query(16, ge=1, le=50), offset: int = Query(0, ge=0)):
    with get_db() as conn:
        total = conn.execute("SELECT COUNT(*) AS count FROM dfp_d7e83b8f").fetchone()["count"]
        rows = conn.execute("SELECT * FROM dfp_d7e83b8f ORDER BY rowid LIMIT ? OFFSET ?", (limit, offset)).fetchall()
    return {"items": [dict(row) for row in rows], "total": total, "limit": limit, "offset": offset, "is_example": all(str(row["routeIdx"]).startswith("MOCK-") for row in rows)}
@app.get("/api/durunubi-courses")
def list_durunubi_courses(limit: int = Query(20, ge=1, le=200), offset: int = Query(0, ge=0)):
    with get_db() as conn:
        total = conn.execute("SELECT COUNT(*) AS count FROM dfp_ee906bd7").fetchone()["count"]
        rows = conn.execute("SELECT * FROM dfp_ee906bd7 ORDER BY rowid LIMIT ? OFFSET ?", (limit, offset)).fetchall()
    example = bool(rows) and all(str(row["crsIdx"] or "").startswith("MOCK-") for row in rows)
    return {"items": [course_from_row(row, index + offset) for index, row in enumerate(rows)], "total": total, "limit": limit, "offset": offset, "is_example": example}
@app.get("/api/forest-trails")
def list_forest_trails(limit: int = Query(20, ge=1, le=50), offset: int = Query(0, ge=0)):
    with get_db() as conn:
        total = conn.execute("SELECT COUNT(*) AS count FROM dfp_ce135e80").fetchone()["count"]
        rows = conn.execute("SELECT * FROM dfp_ce135e80 ORDER BY rowid LIMIT ? OFFSET ?", (limit, offset)).fetchall()
    example = bool(rows) and all(str(row["dullegilid"] or "").startswith("MOCK-") for row in rows)
    return {"items": [forest_trail_from_row(row, index + offset) for index, row in enumerate(rows)], "total": total, "limit": limit, "offset": offset, "is_example": example}
@app.get("/api/trails")
def list_trails():
    with get_db() as conn:
        durunubi_rows = conn.execute("SELECT * FROM dfp_d7e83b8f ORDER BY rowid LIMIT 50").fetchall()
    durunubi = [trail_from_route(row, index) for index, row in enumerate(durunubi_rows)]
    durunubi_example = bool(durunubi_rows) and all(str(row["routeIdx"] or "").startswith("MOCK-") for row in durunubi_rows)
    message = "두루누비 대표 길과 산림청 실시간 둘레길을 함께 불러오고 있어요."
    if durunubi_example:
        message = "두루누비 길 목록은 예시 데이터를 보여드려요. 산림청 둘레길은 실시간으로 불러와요."
    return {"trails": durunubi, "message": message, "source": "한국관광공사 두루누비 정보 서비스 · 산림청 숲서비스 및 둘레길 정보", "count": len(durunubi)}
@app.get("/api/access-url")
def get_access_url():
    with get_db() as conn:
        row = conn.execute("SELECT url, updated_at FROM access_url WHERE id = 1").fetchone()
    return dict(row) if row else None
@app.put("/api/access-url")
def save_access_url(access_url: AccessUrl):
    updated_at = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        conn.execute("INSERT INTO access_url (id, url, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET url=excluded.url, updated_at=excluded.updated_at", (access_url.url, updated_at))
    return {"url": access_url.url, "updated_at": updated_at}
@app.get("/api/profile")
def get_profile(x_device_id: Optional[str] = Header(default=None)):
    device_id = (x_device_id or "").strip()[:120]
    with get_db() as conn:
        if device_id:
            row = conn.execute("SELECT nickname, age_group, gender, body_type, weight_kg FROM device_profiles WHERE device_id = ?", (device_id,)).fetchone()
            return dict(row) if row else None
        row = conn.execute("SELECT nickname, age_group, gender, body_type, weight_kg FROM profile WHERE id = 1").fetchone()
    return dict(row) if row else None
@app.put("/api/profile")
def save_profile(profile: Profile, x_device_id: Optional[str] = Header(default=None)):
    updated_at = datetime.now(timezone.utc).isoformat()
    device_id = (x_device_id or "").strip()[:120]
    with get_db() as conn:
        if device_id:
            conn.execute("INSERT INTO device_profiles (device_id,nickname,age_group,gender,body_type,weight_kg,updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(device_id) DO UPDATE SET nickname=excluded.nickname,age_group=excluded.age_group,gender=excluded.gender,body_type=excluded.body_type,weight_kg=excluded.weight_kg,updated_at=excluded.updated_at", (device_id, profile.nickname, profile.age_group, profile.gender, profile.body_type, profile.weight_kg, updated_at))
        else:
            conn.execute("INSERT INTO profile (id,nickname,age_group,gender,body_type,weight_kg,updated_at) VALUES (1,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET nickname=excluded.nickname,age_group=excluded.age_group,gender=excluded.gender,body_type=excluded.body_type,weight_kg=excluded.weight_kg,updated_at=excluded.updated_at", (profile.nickname, profile.age_group, profile.gender, profile.body_type, profile.weight_kg, updated_at))
    return profile
@app.get("/api/walks")
def list_walks(x_device_id: Optional[str] = Header(default=None)):
    device_id = (x_device_id or "").strip()[:120]
    with get_db() as conn:
        if device_id:
            rows = conn.execute("SELECT * FROM walks WHERE device_id = ? ORDER BY id DESC LIMIT 20", (device_id,)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM walks ORDER BY id DESC LIMIT 20").fetchall()
    return [serialize_walk(row) for row in rows]
@app.post("/api/walks")
def save_walk(walk: Walk, x_device_id: Optional[str] = Header(default=None)):
    created_at = datetime.now(timezone.utc).isoformat()
    device_id = (x_device_id or "").strip()[:120]
    route_points = [point.model_dump() for point in walk.route_points]
    with get_db() as conn:
        cursor = conn.execute("INSERT INTO walks (route_name,distance_m,steps,duration_sec,calories,route_points,created_at,device_id) VALUES (?,?,?,?,?,?,?,?)", (walk.route_name, walk.distance_m, walk.steps, walk.duration_sec, walk.calories, json.dumps(route_points), created_at, device_id))
    return {"id": cursor.lastrowid, **walk.model_dump(), "created_at": created_at}
@app.patch("/api/walks/{walk_id}")
def update_walk_name(walk_id: int, update: WalkNameUpdate, x_device_id: Optional[str] = Header(default=None)):
    name = update.route_name.strip()
    if not name:
        raise HTTPException(status_code=422, detail="기록 이름을 입력해 주세요.")
    device_id = (x_device_id or "").strip()[:120]
    with get_db() as conn:
        if device_id:
            cursor = conn.execute("UPDATE walks SET route_name = ? WHERE id = ? AND device_id = ?", (name, walk_id, device_id))
        else:
            cursor = conn.execute("UPDATE walks SET route_name = ? WHERE id = ?", (name, walk_id))
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="기록을 찾을 수 없습니다.")
    return {"id": walk_id, "route_name": name}

@app.delete("/api/walks/{walk_id}")
def delete_walk(walk_id: int, x_device_id: Optional[str] = Header(default=None)):
    device_id = (x_device_id or "").strip()[:120]
    with get_db() as conn:
        if device_id:
            cursor = conn.execute("DELETE FROM walks WHERE id = ? AND device_id = ?", (walk_id, device_id))
        else:
            cursor = conn.execute("DELETE FROM walks WHERE id = ?", (walk_id,))
    if cursor.rowcount == 0:
        raise HTTPException(status_code=404, detail="기록을 찾을 수 없습니다.")
    return {"ok": True}


PROVINCE_ALIASES = {
    "서울특별시": "서울", "서울시": "서울", "서울": "서울",
    "경기도": "경기", "경기": "경기",
    "인천광역시": "인천", "인천시": "인천", "인천": "인천",
    "강원특별자치도": "강원", "강원도": "강원", "강원": "강원",
    "충청남도": "충남", "충남": "충남",
    "충청북도": "충북", "충북": "충북",
    "대전광역시": "대전", "대전시": "대전", "대전": "대전",
    "세종특별자치시": "세종", "세종시": "세종", "세종": "세종",
    "전북특별자치도": "전북", "전라북도": "전북", "전북": "전북",
    "전라남도": "전남", "전남": "전남",
    "광주광역시": "광주", "광주시": "광주", "광주": "광주",
    "경상북도": "경북", "경북": "경북",
    "경상남도": "경남", "경남": "경남",
    "대구광역시": "대구", "대구시": "대구", "대구": "대구",
    "울산광역시": "울산", "울산시": "울산", "울산": "울산",
    "부산광역시": "부산", "부산시": "부산", "부산": "부산",
    "제주특별자치도": "제주", "제주도": "제주", "제주": "제주",
}

REGION_PRESETS = [
    ("서울", "서울", 37.5665, 126.9780),
    ("경기", "경기", 37.2752, 127.0095),
    ("화성", "경기", 37.1995, 126.8312),
    ("수원", "경기", 37.2636, 127.0286),
    ("안산", "경기", 37.3219, 126.8309),
    ("파주", "경기", 37.7600, 126.7800),
    ("김포", "경기", 37.6152, 126.7156),
    ("연천", "경기", 38.0965, 127.0749),
    ("인천", "인천", 37.4563, 126.7052),
    ("강원", "강원", 37.8228, 128.1555),
    ("강릉", "강원", 37.7519, 128.8761),
    ("고성", "강원", 38.3806, 128.4678),
    ("철원", "강원", 38.1466, 127.3133),
    ("화천", "강원", 38.1062, 127.7082),
    ("속초", "강원", 38.2070, 128.5918),
    ("충남", "충남", 36.6588, 126.6728),
    ("태안", "충남", 36.7456, 126.2979),
    ("서천", "충남", 36.0803, 126.6913),
    ("충북", "충북", 36.6357, 127.4917),
    ("대전", "대전", 36.3504, 127.3845),
    ("세종", "세종", 36.4800, 127.2890),
    ("전북", "전북", 35.8203, 127.1088),
    ("부안", "전북", 35.7317, 126.7330),
    ("전남", "전남", 34.8161, 126.4629),
    ("여수", "전남", 34.7604, 127.6622),
    ("고흥", "전남", 34.6047, 127.2755),
    ("해남", "전남", 34.5711, 126.5989),
    ("영광", "전남", 35.2772, 126.5120),
    ("광양", "전남", 34.9407, 127.6959),
    ("무안", "전남", 34.9905, 126.4817),
    ("신안", "전남", 34.8336, 126.3513),
    ("광주", "광주", 35.1595, 126.8526),
    ("경북", "경북", 36.5760, 128.5056),
    ("포항", "경북", 36.0190, 129.3435),
    ("울진", "경북", 36.9931, 129.4004),
    ("영덕", "경북", 36.4151, 129.3653),
    ("경남", "경남", 35.2383, 128.6924),
    ("거제", "경남", 34.8806, 128.6211),
    ("남해", "경남", 34.8377, 127.8924),
    ("통영", "경남", 34.8544, 128.4332),
    ("창원", "경남", 35.2279, 128.6811),
    ("대구", "대구", 35.8714, 128.6014),
    ("울산", "울산", 35.5384, 129.3114),
    ("부산", "부산", 35.1796, 129.0756),
    ("제주", "제주", 33.4996, 126.5312),
]


def normalize_province(text: Optional[str]) -> str:
    value = (text or "").strip()
    if not value:
        return ""
    for alias, short in PROVINCE_ALIASES.items():
        if alias in value:
            return short
    return ""


def parse_nominatim_address(address: dict, fallback_label: str = "") -> tuple[str, str]:
    province_raw = address.get("province") or address.get("state") or address.get("city") or ""
    province = normalize_province(province_raw)
    city = address.get("city") or address.get("county") or ""
    district = address.get("borough") or address.get("city_district") or address.get("suburb") or address.get("town") or address.get("village") or address.get("quarter") or ""
    parts = []
    for part in (province or province_raw, city, district):
        clean = (part or "").strip()
        if clean and clean not in parts and not (province and clean in PROVINCE_ALIASES and PROVINCE_ALIASES[clean] == province):
            parts.append(clean)
    if province and parts and parts[0] != province:
        parts.insert(0, province)
    label = " ".join(parts[:3]).strip() or fallback_label or "선택한 위치"
    if not province:
        province = normalize_province(label)
    return label, province


def fetch_json_url(url: str):
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "WalkingGoodDayApp/1.0 (local-dev)",
            "Accept-Language": "ko,en;q=0.5",
        },
    )
    with urllib.request.urlopen(req, timeout=4) as response:
        return json.loads(response.read().decode("utf-8"))


def approx_distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1 - a)))


@app.get("/api/geocode")
def geocode_region(q: str = Query(..., min_length=1, max_length=100)):
    term = q.strip()
    if not term:
        raise HTTPException(status_code=422, detail="지역명을 입력해 주세요.")
    try:
        encoded = urllib.parse.urlencode({
            "format": "json",
            "addressdetails": 1,
            "countrycodes": "kr",
            "limit": 1,
            "q": term,
        })
        items = fetch_json_url(f"https://nominatim.openstreetmap.org/search?{encoded}")
        if items:
            first = items[0]
            label, province = parse_nominatim_address(first.get("address") or {}, term)
            if not province:
                province = normalize_province(term)
            return {
                "latitude": float(first["lat"]),
                "longitude": float(first["lon"]),
                "label": label,
                "province": province,
                "source": "nominatim",
            }
    except Exception:
        pass

    normalized_term = normalize_province(term)
    for name, province, lat, lng in REGION_PRESETS:
        if name in term or (normalized_term and name == normalized_term):
            return {
                "latitude": lat,
                "longitude": lng,
                "label": term if len(term) <= 20 else name,
                "province": province,
                "source": "preset",
            }

    return {
        "latitude": 37.5665,
        "longitude": 126.9780,
        "label": term,
        "province": normalized_term,
        "source": "default",
    }


@app.get("/api/reverse-geocode")
def reverse_geocode(lat: float = Query(..., ge=-90, le=90), lng: float = Query(..., ge=-180, le=180)):
    try:
        encoded = urllib.parse.urlencode({
            "format": "json",
            "addressdetails": 1,
            "zoom": 14,
            "lat": lat,
            "lon": lng,
        })
        data = fetch_json_url(f"https://nominatim.openstreetmap.org/reverse?{encoded}")
        if isinstance(data, dict) and data.get("address"):
            label, province = parse_nominatim_address(data["address"], "선택한 위치")
            return {
                "latitude": lat,
                "longitude": lng,
                "label": label,
                "province": province,
                "source": "nominatim",
            }
    except Exception:
        pass

    nearest = min(REGION_PRESETS, key=lambda item: approx_distance_km(lat, lng, item[2], item[3]))
    return {
        "latitude": lat,
        "longitude": lng,
        "label": f"{nearest[1]} {nearest[0]}" if nearest[0] != nearest[1] else nearest[0],
        "province": nearest[1],
        "source": "preset",
    }


def describe_weather(code: int, is_day: int, temp: Optional[float]):
    if code == 0:
        icon, label = ("☀️" if is_day else "🌙"), "맑음"
    elif code in (1, 2):
        icon, label = ("⛅" if is_day else "☁️"), "구름 조금"
    elif code == 3:
        icon, label = "☁️", "흐림"
    elif code in (45, 48):
        icon, label = "🌫️", "안개"
    elif code in (51, 53, 55, 56, 57):
        icon, label = "🌦️", "이슬비"
    elif code in (61, 63, 65, 66, 67, 80, 81, 82):
        icon, label = "🌧️", "비"
    elif code in (71, 73, 75, 77, 85, 86):
        icon, label = "❄️", "눈"
    elif code in (95, 96, 99):
        icon, label = "⛈️", "천둥번개"
    else:
        icon, label = ("☀️" if is_day else "🌙"), "맑음"

    if code in (61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99):
        advice = "비가 와요. 우산 챙기거나 실내 스트레칭 어때요?"
    elif code in (71, 73, 75, 77, 85, 86):
        advice = "눈길 미끄럼 조심하고 따뜻하게 걸어요!"
    elif code in (51, 53, 55, 56, 57):
        advice = "약한 비가 내려요. 가벼운 우산이나 모자가 좋아요."
    elif temp is not None and temp <= 2:
        advice = "쌀쌀한 날씨예요. 목도리·장갑 챙겨 따뜻하게 걸어요!"
    elif temp is not None and temp >= 28:
        advice = "조금 더워요. 물 챙기고 그늘진 길을 추천해요!"
    elif code == 0:
        advice = "맑고 상쾌해요. 가볍게 걷기 딱 좋은 날씨예요!"
    else:
        advice = "걷기 무난한 날씨예요. 오늘도 한 걸음 걸어볼까요?"
    return icon, label, advice


@app.get("/api/weather")
def get_weather(lat: float = Query(37.5665, ge=-90, le=90), lng: float = Query(126.9780, ge=-180, le=180)):
    try:
        encoded = urllib.parse.urlencode({
            "latitude": lat,
            "longitude": lng,
            "current": "temperature_2m,weather_code,is_day",
            "timezone": "Asia/Seoul",
        })
        data = fetch_json_url(f"https://api.open-meteo.com/v1/forecast?{encoded}")
        current = data.get("current") or {}
        temp = current.get("temperature_2m")
        code = int(current.get("weather_code", 0))
        is_day = int(current.get("is_day", 1))
        icon, label, advice = describe_weather(code, is_day, float(temp) if temp is not None else None)
        return {
            "ok": True,
            "temperature": round(float(temp), 1) if temp is not None else None,
            "weather_code": code,
            "is_day": bool(is_day),
            "icon": icon,
            "label": label,
            "advice": advice,
        }
    except Exception:
        return {
            "ok": False,
            "temperature": None,
            "weather_code": 0,
            "is_day": True,
            "icon": "☀️",
            "label": "날씨 확인 중",
            "advice": "실시간 날씨를 잠시 불러오지 못했어요.",
        }


DIST_DIR = os.path.join(BASE_DIR, "dist")
if os.path.isdir(os.path.join(DIST_DIR, "assets")):
    app.mount("/assets", StaticFiles(directory=os.path.join(DIST_DIR, "assets")), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not Found")
    candidate = os.path.join(DIST_DIR, full_path)
    if full_path and os.path.isfile(candidate):
        return FileResponse(candidate)
    index_file = os.path.join(DIST_DIR, "index.html")
    if os.path.isfile(index_file):
        return FileResponse(index_file)
    raise HTTPException(status_code=404, detail="프론트엔드 빌드 파일이 없습니다.")
