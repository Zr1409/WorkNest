"""E2E API smoke test WorkNest. CHỈ chạy với backend trỏ vào DB TEST (vd worknest_it), không chạy với DB thật:
script nạp tiền giả lập, đăng xuất và cố ý đăng nhập sai để kích hoạt giới hạn.

Cách chạy (xem docs/DEVELOPMENT_GUIDE.md): khởi động backend test với
  SPRING_DATASOURCE_URL=...worknest_it  SERVER_PORT=8090  VNPAY_TMN_CODE=E2ETEST1  VNPAY_HASH_SECRET=<giống WORKNEST_E2E_VNP_SECRET>
  MOMO_PARTNER_CODE=E2EMOMO1  MOMO_ACCESS_KEY=E2E_ACCESS  MOMO_SECRET_KEY=<giống WORKNEST_E2E_MOMO_SECRET>  và tham số --momo.endpoint=http://127.0.0.1:8099/create
  (script tự dựng cổng MoMo giả ở cổng 8099, không gọi MoMo thật)
rồi: python -I scripts/e2e_api_smoke.py
Tài khoản/mật khẩu lấy từ comment dữ liệu mẫu của V1. Không in mật khẩu/token.
Lưu ý: mỗi lần chạy ghi 11 lần đăng nhập sai từ 127.0.0.1; chạy >4 lần trong 15 phút sẽ chạm giới hạn theo IP."""
import os, hashlib, hmac, json, sys, time, urllib.parse, urllib.request, concurrent.futures

BASE = os.environ.get("WORKNEST_E2E_BASE", "http://127.0.0.1:8090/api")
SEED_PASSWORD = "123456"           # V1 PHẦN 2: mật khẩu mẫu
CLIENT = "quangbmps2843700@hcmute.edu.vn"
FREELANCER = "quangvdps3668000@hcmute.edu.vn"
VNP_SECRET = os.environ.get("WORKNEST_E2E_VNP_SECRET", "E2E_ONLY_SECRET_NOT_REAL_0123456789")  # khóa giả của server test

results = []
sys.stdout.reconfigure(encoding="utf-8")

def req(method, path, token=None, body=None, params=None):
    url = BASE + path + (("?" + urllib.parse.urlencode(params)) if params else "")
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, method=method)
    r.add_header("Content-Type", "application/json")
    r.add_header("Accept-Language", "vi")
    if token:
        r.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(r, timeout=30) as resp:
            raw = resp.read()
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw) if raw else None
        except ValueError:
            return e.code, None

def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))

def login(email, password=SEED_PASSWORD):
    return req("POST", "/v1/auth/login", body={"email": email, "password": password})

# ---------- 1. Công khai: các API trang chủ/danh sách frontend gọi ----------
st, js = req("GET", "/v1/jobs", params={"freelancerId": 0})  # Jobs.tsx gửi freelancerId ?? 0
check("GET /v1/jobs?freelancerId=0 công khai -> 200 + ResponseObject", st == 200 and "data" in js, f"status={st}")
for path in ["/v1/jobs/top-6", "/v1/categories", "/v1/jobs/skills", "/v1/freelancers",
             "/v1/voucher-packages", "/v1/clients/active", "/v1/employer-directory",
             "/v1/community/summary", "/v1/banners", "/v1/degrees", "/v1/majors", "/v1/schools"]:
    st, js = req("GET", path)
    check(f"GET {path} công khai -> 200 + ResponseObject", st == 200 and isinstance(js, dict) and "data" in js,
          f"status={st}")

st, _ = req("GET", "/v1/account/get-all")
check("API admin không token -> 401", st == 401, f"status={st}")

# ---------- 2. Đăng nhập ----------
st, js = login(CLIENT)
check("Đăng nhập client mẫu -> 200 có accessToken/refreshToken",
      st == 200 and js["data"].get("accessToken") and js["data"].get("refreshToken"), f"status={st}")
c = js["data"]; ctok = c["accessToken"]
st, js = login(FREELANCER)
check("Đăng nhập freelancer mẫu -> 200", st == 200, f"status={st}")
f = js["data"]; ftok = f["accessToken"]

st, js = req("GET", "/v1/auth/me", ctok)
check("/auth/me trả đúng vai trò", st == 200 and js["data"]["role"] == "CLIENT", f"status={st}")

# ---------- 3. API cần đăng nhập mà frontend dùng ----------
for path, params in [("/v1/payments/balance", {"userId": c["userId"]}),
                     ("/v1/transactions", {"userId": c["userId"]}),
                     (f"/v1/clients/soldpackages/current/{c['clientId']}", None),
                     (f"/v1/clients/soldpackages/history/{c['clientId']}", None),
                     (f"/notifications/unread-count/{c['userId']}", None),
                     (f"/chat/conversations/{c['userId']}", None),
                     ("/v1/work-projects", None),
                     (f"/v1/jobs/PostedJobs/{c['clientId']}", None)]:
    st, js = req("GET", path, ctok, params=params)
    check(f"GET {path} (chủ sở hữu) -> 200", st == 200, f"status={st}")

# ---------- 4. Phân quyền / IDOR ----------
for method, path in [("GET", f"/notifications/{c['userId']}"),
                     ("POST", f"/notifications/read-all/{c['userId']}")]:
    st, _ = req(method, path, ftok)
    check(f"Thông báo người khác {method} -> 403", st == 403, f"status={st}")
for attempt in range(2):
    st, _ = req("POST", f"/notifications/read-all/{c['userId']}", ctok)
    check(f"Đánh dấu đã đọc lần {attempt + 1}", st == 200, f"status={st}")
st, _ = req("GET", "/v1/payments/balance", ftok, params={"userId": c["userId"]})
check("IDOR: freelancer xem số dư của client -> 403", st == 403, f"status={st}")
st, _ = req("GET", f"/v1/transactions", ftok, params={"userId": c["userId"]})
check("IDOR: freelancer xem giao dịch của client -> 403", st == 403, f"status={st}")
st, _ = req("GET", "/v1/account/get-all", ctok)
check("Client gọi API admin -> 403", st == 403, f"status={st}")
st, _ = req("POST", "/v1/jobs/apply", ctok, body={})
check("Client gọi API của freelancer (apply) -> 403", st == 403, f"status={st}")
st, js = req("GET", f"/v1/clients/{c['clientId']}/companies", ctok)
companies = (js or {}).get("data") or []
if companies:
    cid = companies[0]["id"]
    st, _ = req("GET", f"/v1/companies/{cid}", ctok)
    check("GET /companies/{id} chủ sở hữu -> 200", st == 200, f"status={st}")
    st, _ = req("GET", f"/v1/companies/{cid}", ftok)
    check("GET /companies/{id} người khác -> 403 (mới)", st == 403, f"status={st}")
else:
    check("Có công ty mẫu để thử /companies/{id}", False, "client mẫu không có công ty")

# ---------- 5. Nạp tiền VNPay: tạo URL, IPN song song, return URL ----------
st, js = req("GET", "/v1/payments/balance", ctok, params={"userId": c["userId"]})
before = float(js["data"]["balance"])
st, js = req("GET", "/v1/payments/vnpay", ctok, params={"amount": 50000})
check("Tạo URL VNPay -> 200", st == 200 and "vnp_SecureHash=" in js["data"]["url"], f"status={st}")
q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(js["data"]["url"]).query))
txn = q["vnp_TxnRef"]
check("Server tự đặt vnp_Amount = 50000*100", q["vnp_Amount"] == "5000000", q.get("vnp_Amount"))

def signed(fields):
    names = sorted(k for k, v in fields.items() if v)
    data = "&".join(urllib.parse.quote_plus(k) + "=" + urllib.parse.quote_plus(fields[k]) for k in names)
    out = dict(fields)
    out["vnp_SecureHash"] = hmac.new(VNP_SECRET.encode(), data.encode(), hashlib.sha512).hexdigest()
    return out

ipn = signed({"vnp_TxnRef": txn, "vnp_Amount": "5000000", "vnp_ResponseCode": "00",
              "vnp_TransactionStatus": "00", "vnp_TmnCode": os.environ.get("WORKNEST_E2E_TMN", "E2ETEST1")})
forged = dict(ipn); forged["vnp_Amount"] = "500000000"
st, js = req("GET", "/v1/payments/vnpay-ipn", params=forged)
check("IPN sửa số tiền -> RspCode 97", js and js.get("RspCode") == "97", str(js))

with concurrent.futures.ThreadPoolExecutor(8) as ex:
    codes = list(ex.map(lambda _: req("GET", "/v1/payments/vnpay-ipn", params=ipn)[1]["RspCode"], range(8)))
check("8 IPN song song: đúng một 00, còn lại 02", codes.count("00") == 1 and codes.count("02") == 7, str(codes))
st, js = req("POST", "/v1/payments/vnpay-callback", ctok, body=ipn)
check("Return URL sau IPN -> 200, SUCCESS, không cộng lần hai",
      st == 200 and js["data"]["transactionStatus"] == "SUCCESS", f"status={st}")
st, js = req("POST", "/v1/payments/vnpay-callback", ftok, body=ipn)
check("Return URL của giao dịch người khác -> 403", st == 403, f"status={st}")
st, js = req("GET", "/v1/payments/balance", ctok, params={"userId": c["userId"]})
after = float(js["data"]["balance"])
check("Số dư tăng đúng 50.000", abs(after - before - 50000) < 0.001, f"{before} -> {after}")

# ---------- 5b. Bảng tin: bài đăng của client/freelancer ----------
st, js = req("GET", "/v1/community/posts")
check("GET /community/posts công khai -> 200 có items", st == 200 and isinstance(js["data"].get("items"), list), f"status={st}")
st, _ = req("POST", "/v1/community/posts", body={"body": "Không token"})
check("Đăng bài không token -> 401", st == 401, f"status={st}")
st, js = req("POST", "/v1/community/posts", ftok, body={"body": "Bài E2E của freelancer", "imageUrl": "https://img.example/e2e.png"})
fpost = (js or {}).get("data") or {}
check("Freelancer đăng bài -> 200, target post:<id>, tác giả person:<id>",
      st == 200 and fpost.get("target") == f"post:{fpost.get('id')}" and str(fpost.get("authorTarget", "")).startswith("person:"),
      f"status={st}")
st, js = req("POST", "/v1/community/posts", ctok, body={"body": "Bài E2E của nhà tuyển dụng"})
cpost = (js or {}).get("data") or {}
check("Client đăng bài -> 200, tác giả company:<id>", st == 200 and str(cpost.get("authorTarget", "")).startswith("company:"), f"status={st}")
st, js = req("POST", "/v1/community/posts", ftok, body={"body": "x", "imageUrl": "javascript:alert(1)"})
check("Ảnh không phải http(s) -> 400", st == 400, f"status={st}")
st, _ = req("PUT", f"/v1/community/posts/{fpost.get('id')}", ctok, body={"body": "Sửa bài người khác"})
check("Client sửa bài của freelancer -> 403", st == 403, f"status={st}")
st, js = req("PUT", f"/v1/community/posts/{fpost.get('id')}", ftok, body={"body": "Bài E2E đã sửa"})
check("Tác giả sửa bài -> 200, có updatedAt", st == 200 and js["data"]["body"] == "Bài E2E đã sửa" and js["data"]["updatedAt"], f"status={st}")
st, _ = req("PUT", "/v1/community/likes", ctok, params={"target": fpost.get("target")})
st2, js = req("POST", "/v1/community/comments", ctok, body={"target": fpost.get("target"), "body": "Hay quá"})
st3, js3 = req("GET", "/v1/community/summary", params={"targets": fpost.get("target")})
stat = (js3 or {}).get("data", {}).get("stats", [{}])[0]
check("Thích + bình luận bài đăng -> đếm đúng", st == 200 and st2 == 200 and stat.get("likes") == 1 and stat.get("comments") == 1,
      f"like={st} comment={st2} stat={stat}")
st, js = req("GET", "/v1/community/posts", params={"size": 1})
check("Phân trang size=1 trả nextBefore", st == 200 and len(js["data"]["items"]) == 1 and js["data"]["nextBefore"], f"status={st}")
st, _ = req("DELETE", f"/v1/community/posts/{fpost.get('id')}", ctok)
check("Client xóa bài của freelancer -> 403", st == 403, f"status={st}")
st, _ = req("DELETE", f"/v1/community/posts/{fpost.get('id')}", ftok)
st2, _ = req("GET", f"/v1/community/posts/{fpost.get('id')}")
check("Tác giả xóa bài -> 200, sau đó GET -> 404", st == 200 and st2 == 404, f"delete={st} get={st2}")

# ---------- 5c. Đánh giá theo dự án ----------
st, js = req("GET", "/v1/work-projects", ctok, params={"size": 50})
projects = (js or {}).get("data", {}).get("items", []) if st == 200 else []
open_p = next((p for p in projects if p.get("status") != "COMPLETED"), None)
done_p = next((p for p in projects if p.get("status") == "COMPLETED"), None)
check("Client mẫu có dự án chưa xong và đã xong để thử đánh giá", open_p and done_p, f"status={st} n={len(projects)}")
if open_p:
    st, js = req("GET", f"/v1/work-projects/{open_p['id']}/reviews", ctok)
    rv = (js or {}).get("data") or {}
    check("GET /work-projects/{id}/reviews (client) -> 200, myRole=CLIENT, canReview=false khi chưa xong",
          st == 200 and rv.get("myRole") == "CLIENT" and rv.get("canReview") is False, f"status={st} rv={rv}")
    st, _ = req("GET", f"/v1/work-projects/{open_p['id']}/reviews")
    check("Xem đánh giá dự án không token -> 401", st == 401, f"status={st}")
    st, js = req("POST", f"/v1/work-projects/{open_p['id']}/reviews", ctok, body={"rating": 5, "note": "Tốt"})
    check("Đánh giá khi dự án chưa hoàn thành -> 400 (projectNotCompleted)", st == 400, f"status={st}")
    st, _ = req("POST", f"/v1/jobs/{open_p.get('freelancerJobId') or 0}/freelance/review", ctok, body={"rating": 5, "note": "x"})
    check("API đánh giá cũ cũng chặn khi dự án chưa hoàn thành -> 400", st == 400, f"status={st}")
if done_p:
    st, js = req("GET", f"/v1/work-projects/{done_p['id']}/reviews", ftok)
    rv = (js or {}).get("data") or {}
    check("Freelancer xem đánh giá dự án đã xong -> 200, myRole=FREELANCER", st == 200 and rv.get("myRole") == "FREELANCER", f"status={st}")
    st, _ = req("POST", f"/v1/work-projects/{done_p['id']}/reviews", ftok, body={"rating": 9, "note": "x"})
    check("Điểm ngoài 1–5 -> 400", st == 400, f"status={st}")

# ---------- 5d. Nạp tiền MoMo (cổng giả lập cục bộ, không gọi MoMo thật) ----------
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

MOMO_SECRET = os.environ.get("WORKNEST_E2E_MOMO_SECRET", "E2E_ONLY_MOMO_SECRET_NOT_REAL_01")
MOMO_PARTNER = os.environ.get("WORKNEST_E2E_MOMO_PARTNER", "E2EMOMO1")
MOMO_ACCESS = os.environ.get("WORKNEST_E2E_MOMO_ACCESS", "E2E_ACCESS")
momo_requests = []

class MoMoStub(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
        momo_requests.append(body)
        out = json.dumps({"resultCode": 0, "payUrl": "https://momo.stub/pay/" + body["orderId"]}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(out)
    def log_message(self, *a):
        pass

stub = HTTPServer(("127.0.0.1", 8099), MoMoStub)
threading.Thread(target=stub.serve_forever, daemon=True).start()

st, js = req("GET", "/v1/payments/methods", ctok)
methods = {m["code"]: m for m in (js or {}).get("data", [])}
check("GET /payments/methods -> VNPAY và MOMO đều bật", st == 200 and methods.get("MOMO", {}).get("enabled") and methods.get("VNPAY", {}).get("enabled"), f"status={st}")
st, _ = req("POST", "/v1/payments/momo", ctok, params={"amount": "5000"})
check("MoMo số tiền < 10.000 -> 400", st == 400, f"status={st}")
balance_before = req("GET", "/v1/payments/balance", ctok, params={"userId": c["userId"]})[1]["data"]["balance"]
st, js = req("POST", "/v1/payments/momo", ctok, params={"amount": "60000"})
sent = momo_requests[-1] if momo_requests else {}
raw = (f"accessKey={MOMO_ACCESS}&amount=60000&extraData=&ipnUrl={sent.get('ipnUrl')}&orderId={sent.get('orderId')}"
       f"&orderInfo={sent.get('orderInfo')}&partnerCode={MOMO_PARTNER}&redirectUrl={sent.get('redirectUrl')}"
       f"&requestId={sent.get('requestId')}&requestType={sent.get('requestType')}")
check("POST /payments/momo -> 200 payUrl, gửi MoMo đúng số tiền và chữ ký HMAC-SHA256",
      st == 200 and js["data"]["url"].endswith(str(sent.get("orderId"))) and sent.get("amount") == 60000
      and sent.get("signature") == hmac.new(MOMO_SECRET.encode(), raw.encode(), hashlib.sha256).hexdigest(), f"status={st}")
order = sent.get("orderId")

def momo_result(amount, code):
    f_ = {"partnerCode": MOMO_PARTNER, "orderId": order, "requestId": order, "amount": amount,
          "orderInfo": sent.get("orderInfo"), "orderType": "momo_wallet", "transId": 99, "resultCode": code,
          "message": "ok", "payType": "qr", "responseTime": 1, "extraData": ""}
    keys = ["amount", "extraData", "message", "orderId", "orderInfo", "orderType", "partnerCode", "payType",
            "requestId", "responseTime", "resultCode", "transId"]
    data = f"accessKey={MOMO_ACCESS}&" + "&".join(f"{k}={f_[k]}" for k in keys)
    f_["signature"] = hmac.new(MOMO_SECRET.encode(), data.encode(), hashlib.sha256).hexdigest()
    return f_

bad = momo_result(60000, 0); bad["amount"] = 6000000
st, _ = req("POST", "/v1/payments/momo-ipn", body=bad)
check("IPN MoMo sửa số tiền (sai chữ ký) -> 400", st == 400, f"status={st}")
with concurrent.futures.ThreadPoolExecutor(6) as pool:
    codes = list(pool.map(lambda _: req("POST", "/v1/payments/momo-ipn", body=momo_result(60000, 0))[0], range(6)))
balance_after = req("GET", "/v1/payments/balance", ctok, params={"userId": c["userId"]})[1]["data"]["balance"]
check("6 IPN MoMo song song (công khai) -> đều 204, ví cộng đúng 60.000 một lần",
      codes == [204] * 6 and abs(float(balance_after) - float(balance_before) - 60000) < 0.01,
      f"codes={codes} before={balance_before} after={balance_after}")
ret = {k: str(v) for k, v in momo_result(60000, 0).items()}
st, js = req("POST", "/v1/payments/momo-callback", ctok, body=ret)
check("Return MoMo sau IPN -> 200 SUCCESS, codeVnp=00", st == 200 and js["data"]["transactionStatus"] == "SUCCESS" and js["data"]["codeVnp"] == "00", f"status={st}")
st, _ = req("POST", "/v1/payments/momo-callback", ftok, body=ret)
check("Return MoMo của người khác -> 403", st == 403, f"status={st}")
st, js = req("GET", "/v1/transactions", ctok, params={"userId": c["userId"]})
rows = js["data"] if st == 200 and isinstance(js.get("data"), list) else (js or {}).get("data", {}).get("content", [])
check("Lịch sử giao dịch có paymentMethod=MOMO", any(r.get("paymentMethod") == "MOMO" for r in rows), f"status={st}")
status_path = "/v1/payments/momo/status"
st, js = req("GET", status_path, ctok, params={"orderId": order})
check("MoMo owner status", st == 200 and js["data"]["transactionStatus"] == "SUCCESS")
check("MoMo poll limit", req("GET", status_path, ctok, params={"orderId": order})[0] == 429)
check("MoMo other owner", req("GET", status_path, ftok, params={"orderId": order})[0] in (403, 404))
check("MoMo anonymous", req("GET", status_path, params={"orderId": order})[0] in (401, 403))
for result, expected in [(1006, "FAILED"), (0, "SUCCESS")]:
    st, _ = req("POST", "/v1/payments/momo", ctok, params={"amount": "10000"})
    assert st == 200
    sent = momo_requests[-1]
    order = sent["orderId"]
    ipn = momo_result(10000, result)
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        first = pool.submit(req, "POST", "/v1/payments/momo-ipn", body=ipn)
        second = pool.submit(req, "POST", "/v1/payments/momo-callback", ctok,
                             body={k: str(v) for k, v in ipn.items()})
        st, js = second.result()
        check("MoMo concurrent return/IPN " + expected, first.result()[0] == 204 and st == 200
              and js["data"]["transactionStatus"] == expected)
    now = req("GET", "/v1/payments/balance", ctok, params={"userId": c["userId"]})[1]["data"]["balance"]
    check("MoMo exact credit " + expected, float(now) - float(balance_after) == (0 if result else 10000))
stub.shutdown()

# ---------- 6. Đăng xuất thu hồi token ----------
st, js = login(FREELANCER)
tok, rtok = js["data"]["accessToken"], js["data"]["refreshToken"]
time.sleep(1.1)  # iat có độ phân giải giây
st, _ = req("POST", "/v1/auth/logout", tok)
check("POST /auth/logout -> 200", st == 200, f"status={st}")
st, _ = req("GET", "/v1/auth/me", tok)
check("Access token sau logout -> 401", st == 401, f"status={st}")
st, _ = req("POST", "/v1/auth/refresh-token", params={"refreshToken": rtok})
check("Refresh token sau logout bị từ chối", st in (400, 401), f"status={st}")
time.sleep(1.1)
st, js = login(FREELANCER)
check("Đăng nhập lại sau logout -> token mới dùng được",
      st == 200 and req("GET", "/v1/auth/me", js["data"]["accessToken"])[0] == 200, f"status={st}")
st, _ = req("POST", "/v1/auth/logout")
check("Logout không token -> 401", st == 401, f"status={st}")

# ---------- 7. Giới hạn đăng nhập sai ----------
victim = "e2e-nonexistent-user@worknest.test"
statuses = [login(victim, "wrong-password")[0] for _ in range(10)]
st, js = login(victim, "wrong-password")
check("10 lần sai cùng email+IP, lần 11 bị chặn với message auth.tooManyAttempts",
      st == 417 and "quá nhiều" in (js or {}).get("message", ""), f"10 lần đầu={set(statuses)} lần 11={st}")

# ---------- Kết quả ----------
ok = sum(1 for _, p, _ in results if p)
for name, p, d in results:
    print(("PASS " if p else "FAIL ") + name + ("" if p else f"  [{d}]"))
print(f"\nTỔNG: {ok}/{len(results)} PASS")
sys.exit(0 if ok == len(results) else 1)
