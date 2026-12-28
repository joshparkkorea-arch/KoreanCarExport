"""Read public listing pages, cache original photos privately and prepare estimated 3D.

No login, token extraction, challenge bypass or arbitrary URL fetching is used.
Only records with a retrievable original performance report enter the catalogue.
"""
import argparse
import concurrent.futures
import hashlib
import fcntl
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(os.environ.get("DATA_DIR", ROOT / ".data")).resolve()
ALLOWED = {"www.heydealer.com", "image.heydealer.com"}


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if urllib.parse.urlparse(newurl).scheme != "https" or urllib.parse.urlparse(newurl).hostname not in ALLOWED:
            raise ValueError("Unapproved redirect")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(url, limit=6_000_000):
    p = urllib.parse.urlparse(url)
    if p.scheme != "https" or p.hostname not in ALLOWED or p.username or p.port:
        raise ValueError("Unapproved source")
    req = urllib.request.Request(url, headers={"User-Agent": "KoreanCarExport/0.2 (public listing preview)", "Accept": "text/html,image/webp,*/*"})
    with urllib.request.build_opener(SafeRedirect()).open(req, timeout=25) as r:
        data = r.read(limit + 1)
        if len(data) > limit:
            raise ValueError("Asset exceeds size limit")
        return data, r.headers.get("Content-Type", "")


def car_from_html(html):
    # Parse JSON data only; never evaluate JavaScript from a supplier page.
    for match in re.finditer(r"self\.__next_f\.push\((.*?)\)</script>", html, re.S):
        try:
            block = json.loads(match.group(1))
            if len(block) < 2 or not isinstance(block[1], str):
                continue
            for line in block[1].splitlines():
                pos = line.find(":")
                if pos < 0:
                    continue
                try:
                    value = json.loads(line[pos + 1:])
                except ValueError:
                    continue
                if isinstance(value, list) and len(value) > 3 and isinstance(value[3], dict):
                    car = value[3].get("car")
                    if isinstance(car, dict) and "detail_info" in car and "hash_id" in car:
                        return car
        except (ValueError, TypeError):
            continue
    raise ValueError("Listing data was not present")


def image_url(url):
    p = urllib.parse.urlparse(url)
    if p.scheme != "https" or p.hostname != "prnd-car-purchase.s3.ap-northeast-2.amazonaws.com" or p.username or p.port or not p.path.startswith("/media/cars/") or "/../" in p.path:
        raise ValueError("Unapproved photo origin")
    return "https://image.heydealer.com/unsafe/1600x0/filters:format(webp):quality(90)/" + url


def cache_image(item, folder="photos"):
    url = item.get("url", "")
    asset_id = hashlib.sha256(url.encode()).hexdigest()[:32]
    path = DATA / folder / (asset_id + ".webp")
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or time.time() - path.stat().st_mtime > 86400:
        body, content_type = fetch(image_url(url), 6_000_000)
        if "image/webp" not in content_type or body[:4] != b"RIFF" or body[8:12] != b"WEBP" or len(body) < 1024:
            raise ValueError("Photo was not a valid WebP image")
        # Reject provider metadata; do not rewrite or retouch original pixels.
        if any(tag in body for tag in [b"EXIF", b"XMP "]):
            raise ValueError("Photo contains metadata requiring review")
        temp = path.with_suffix(".tmp")
        temp.write_bytes(body)
        temp.replace(path)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    return {"id": asset_id, "file": path.name, "digest": digest, "category": "exterior" if item.get("category_group") == "outside" else "interior" if item.get("category_group") == "inside" else "detail", "sourceUrl": url}


BRANDS = {"기아": "Kia", "현대": "Hyundai", "제네시스": "Genesis", "쉐보레": "Chevrolet", "르노코리아": "Renault", "쌍용": "KG Mobility", "KG모빌리티": "KG Mobility", "벤츠": "Mercedes-Benz", "아우디": "Audi", "폭스바겐": "Volkswagen", "테슬라": "Tesla", "볼보": "Volvo", "토요타": "Toyota", "렉서스": "Lexus", "포르쉐": "Porsche", "미니": "MINI", "랜드로버": "Land Rover"}
MODELS = {"그랜저": "Grandeur", "아반떼": "Avante", "쏘나타": "Sonata", "싼타페": "Santa Fe", "팰리세이드": "Palisade", "투싼": "Tucson", "스타리아": "Staria", "캐스퍼": "Casper", "베뉴": "Venue", "카니발": "Carnival", "쏘렌토": "Sorento", "스포티지": "Sportage", "셀토스": "Seltos", "모닝": "Morning", "레이": "Ray", "니로": "Niro", "모하비": "Mohave", "스팅어": "Stinger", "트랙스": "Trax", "트레일블레이저": "Trailblazer", "말리부": "Malibu", "티볼리": "Tivoli", "렉스턴": "Rexton", "토레스": "Torres", "코나": "Kona", "아이오닉": "Ioniq", "클래스": "Class", "디스커버리": "Discovery", "디펜더": "Defender", "레인지로버": "Range Rover", "쿠퍼": "Cooper", "모델": "Model"}
TRIMS = {"럭셔리": "Luxury", "프레스티지": "Prestige", "시그니처": "Signature", "노블레스": "Noblesse", "인스퍼레이션": "Inspiration", "프리미엄": "Premium", "익스클루시브": "Exclusive", "모던": "Modern", "스마트": "Smart", "디럭스": "Deluxe", "가솔린": "Petrol", "디젤": "Diesel", "하이브리드": "Hybrid", "터보": "Turbo", "롱레인지": "Long Range", "화이트": "White", "블랙": "Black", "에디션": "Edition", "페이스리프트": "Facelift", "더 뉴": "", "올 뉴": "", "뉴 ": "", "완전변경": ""}


def latin_name(value):
    text = str(value or "")
    for old, new in {**BRANDS, **MODELS, **TRIMS}.items():
        text = text.replace(old, new)
    # Do not invent translated trim/specifications that cannot be mapped.
    return re.sub(r"\s+", " ", re.sub(r"[가-힣]+", " ", text)).strip(" /-")


def normalized(car, photos, reports):
    d = car["detail_info"]
    record = d["inspection_records"]
    model = latin_name(d.get("model_part_name"))
    if not model:
        raise ValueError("Model translation unavailable")
    make = BRANDS.get(d.get("brand_name"), latin_name(d.get("brand_name")))
    body = "van" if any(x in model for x in ["Carnival", "Staria", "Starex"]) else "suv" if any(x in model for x in ["Santa Fe", "Palisade", "Tucson", "Sportage", "Sorento", "Seltos", "Niro", "Mohave", "Tivoli", "Rexton", "Torres", "Kona", "Trax", "Trailblazer", "GV", "Model Y", "X1", "X3", "X5", "X7", "Q3", "Q5", "Q7", "GL", "XC", "Range Rover", "Discovery", "Defender"]) else "sedan"
    fuel = {"gasoline": "petrol", "diesel": "diesel", "electric": "electric", "hybrid": "hybrid", "lpg": "lpg", "gasoline_hybrid": "hybrid"}.get(d.get("fuel"), "unknown")
    color = d.get("color_and_trim", {})
    hex_color = (color.get("exterior_color_codes") or ["#808080"])[0]
    if not re.fullmatch(r"#[0-9A-Fa-f]{6}", hex_color):
        hex_color = "#808080"
    color_name = "white" if hex_color.upper() == "#FFFFFF" else "black" if hex_color.upper() == "#000000" else "unknown"
    def dimension(key, default):
        value = re.sub(r"[^\d.]", "", str(d.get(key, "")))
        return float(value) / 1000 if value and 200 < float(value) < 10000 else default
    uid = "kce-" + hashlib.sha256(("public-car:" + car["hash_id"]).encode()).hexdigest()[:20]
    source_version = hashlib.sha256(json.dumps({"photos": [p["digest"] for p in photos], "report": [r["digest"] for r in reports], "date": record["date"]}, sort_keys=True).encode()).hexdigest()[:24]
    repairs = [{"part": str(r.get("part", "unknown")), "repair": str(r.get("repair", "unknown"))} for r in record.get("accident_repairs", [])]
    return {"id": uid, "make": make, "model": model, "trim": latin_name(d.get("grade_name")), "year": int(d["year"]), "km": int(d["mileage"]), "krw": int(car["price"] * 10000), "fuel": fuel, "body": body, "location": "South Korea", "color": color_name, "paintHex": hex_color, "engine": f'{d.get("displacement", "—"):,} cc' if isinstance(d.get("displacement"), (int, float)) else "—", "seats": None, "korean": make in ["Hyundai", "Kia", "Genesis", "KG Mobility", "Chevrolet", "Renault"], "commercial": False, "supercar": make in ["Ferrari", "Lamborghini", "McLaren"], "photo": 0, "photos": photos, "features": [], "inspectionVerified": True, "inspectionDate": record["date"], "oil": "unknown", "gearboxOil": "unknown", "repaired": len(repairs) > 0, "report": {"repairs": repairs, "translationComplete": False, "originalRetrieved": True, "files": reports}, "demo": False, "available": car.get("sale_status") == "listed", "sourceUrl": f'https://www.heydealer.com/market/cars/{car["hash_id"]}', "sourceProvider": "heydealer", "sourceVersion": source_version, "fetchedAt": datetime.now(timezone.utc).isoformat(), "asset3d": None, "dimensions": {"length": dimension("car_length", 4.7), "width": dimension("car_width", 1.85), "height": 1.78 if body == "suv" else 1.9 if body == "van" else 1.47, "heightEstimated": True}}


def synchronize(limit):
    DATA.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DATA / "kce.sqlite", timeout=30)
    db.execute("PRAGMA journal_mode=WAL")
    html = fetch("https://www.heydealer.com/market/cars")[0].decode()
    ids = list(dict.fromkeys(re.findall(r'href="/market/cars/([A-Za-z0-9_-]+)"', html)))[:limit]
    success, errors = [], []
    for source_id in ids:
        try:
            raw = car_from_html(fetch(f"https://www.heydealer.com/market/cars/{source_id}")[0].decode())
            if raw.get("sale_status") != "listed":
                uid = "kce-" + hashlib.sha256(("public-car:" + source_id).encode()).hexdigest()[:20]
                previous = db.execute("SELECT data FROM vehicles WHERE id=?", (uid,)).fetchone()
                if previous:
                    old = json.loads(previous[0])
                    old["available"] = False
                    db.execute("UPDATE vehicles SET data=? WHERE id=?", (json.dumps(old, ensure_ascii=False), uid))
                    db.commit()
                continue
            detail = raw["detail_info"]
            record = detail.get("inspection_records")
            if not record or not record.get("date") or not record.get("images"):
                continue
            reports = [cache_image(r, "reports") for r in record["images"][:5]]
            photos, seen = [], set()
            with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
                futures = [pool.submit(cache_image, i) for i in detail.get("images", [])[:80] if i.get("category_group") in {"outside", "inside", "scratch", "underbody"}]
                for f in futures:
                    try:
                        p = f.result()
                        if p["digest"] not in seen:
                            photos.append(p)
                            seen.add(p["digest"])
                    except (ValueError, OSError, urllib.error.URLError):
                        pass
            if not photos:
                continue
            vehicle = normalized(raw, photos, reports)
            previous = db.execute("SELECT data FROM vehicles WHERE id=?", (vehicle["id"],)).fetchone()
            if previous:
                old = json.loads(previous[0])
                if not old.get("available", True):
                    vehicle["available"] = False
                if old.get("sourceVersion") == vehicle["sourceVersion"]:
                    vehicle["asset3d"] = old.get("asset3d")
            db.execute("INSERT OR REPLACE INTO vehicles(id,data) VALUES(?,?)", (vehicle["id"], json.dumps(vehicle, ensure_ascii=False)))
            db.commit()
            success.append({"id": vehicle["id"], "name": vehicle["make"] + " " + vehicle["model"], "photos": len(photos), "reportPages": len(reports)})
            print(json.dumps(success[-1]), flush=True)
        except (ValueError, KeyError, TypeError, OSError, urllib.error.URLError) as e:
            errors.append({"listing": source_id, "error": type(e).__name__})
    status = {"updatedAt": datetime.now(timezone.utc).isoformat(), "imported": len(success), "failed": len(errors), "mode": "public-preview", "scope": "first-page", "provider": "heydealer"}
    if success:
        db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('catalog_source_active','public-preview')")
    db.execute("INSERT OR REPLACE INTO meta(key,value) VALUES('catalog_sync',?)", (json.dumps(status),))
    db.commit()
    db.close()
    if shutil.which("blender") and success:
        result = subprocess.run(["blender", "--background", "--factory-startup", "--threads", "2", "--python", str(ROOT / "scripts/generate_models.py"), "--", str(DATA)], cwd=ROOT, capture_output=True, text=True, timeout=300)
        print(json.dumps({"modelGenerationExit": result.returncode}), flush=True)
        if result.returncode:
            (DATA / "model-generation.log").write_text(result.stdout[-5000:] + result.stderr[-2000:])
    print(json.dumps(status), flush=True)
    if not success:
        raise SystemExit(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=8)
    args = parser.parse_args()
    DATA.mkdir(parents=True, exist_ok=True)
    with open(DATA / "catalog-sync.lock", "w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit("A catalogue refresh is already running")
        synchronize(max(1, min(args.limit, 30)))
