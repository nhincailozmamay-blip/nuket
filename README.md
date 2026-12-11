# Bot nuke (Node.js + discord.js v14)

Project riêng cho nuke + raider đa token. Chạy trong VSCode.
Không liên quan gì tới bot chửi — 2 project hoàn toàn độc lập.

## 1. Cài

```
cd nuke-bot
npm install
```

Copy `.env.example` → `.env`:

```
BOT_TOKEN=token_bot_cua_ban
PREFIX=!
STATS_CHANNEL_ID=
CONCURRENCY=3
```

Vào Developer Portal → Bot → bật **Message Content Intent** + **Server Members Intent**
(thiếu cái đầu bot không đọc lệnh, thiếu cái sau `!nickall` / `!banall` không lấy được member).

## 2. Chạy

Mở folder `nuke-bot` bằng VSCode → **F5** → chọn "Bot nuke".
Hoặc: `npm start`

## 3. Lệnh

| Lệnh | Chức năng |
|---|---|
| `!nuke [số_kênh] [số_vòng_spam] [tên]` | combo đầy đủ: đổi tên server → xoá sạch kênh + role → ban/kick toàn bộ member → tạo lại kênh + role rác → spam |
| `!banall` / `!kickall` | ban / kick sạch member (giữ bạn và chính bot) |
| `!delchannels` / `!delroles` | xoá hết kênh / hết role thấp hơn bot |
| `!spawn 50 nuked` | tạo 50 kênh tên `nuked-0-b1x...` |
| `!spam 20 nội_dung` | spam 20 vòng vào mọi kênh |
| `!admin @user` | tạo role full quyền + gán |
| `!nickall <tên>` | đổi nick hàng loạt |
| `!dmall <nội_dung>` | DM hàng loạt |
| `!rename <tên>` / `!icon <url>` | đổi tên / avatar server |
| `!setstats 1234567890123456789` / `!setstats off` | bật/tắt kênh báo cáo |
| `!stats 10` | 10 lần chạy gần nhất |
| `!help` | bảng lệnh |

Mặc định chạy song song 3 request (`CONCURRENCY`), có semaphore + tự đọc `retry_after`
khi bị 429 nên không chết giữa chừng.

## 4. Báo cáo thống kê

Mỗi lệnh chạy xong tự gửi 1 embed vào `STATS_CHANNEL_ID`: server + ID, người chạy + ID,
thời gian, request ok / lỗi / rate-limit, và bảng chi tiết từng hành động.
Màu embed: xanh = sạch, cam = có lỗi, đỏ = lỗi nặng.

Điền ID kênh bằng `.env` hoặc bằng lệnh `!setstats <id>` (khỏi sửa file).
Mọi lần chạy còn ghi vào `stats_log.jsonl` (giữ 2000 bản ghi gần nhất).

## 5. Raider đa token

`src/raider.js` — join hàng loạt rồi spam, không cần bot token để chạy
(chỉ cần bot token / webhook nếu muốn gửi báo cáo về Discord).

`tokens.txt`: mỗi dòng 1 token user.

```
node src/raider.js --tokens tokens.txt --invite discord.gg/abc123 --rounds 3 --channels 5 --delay 1500
```

| Flag | Ý nghĩa |
|---|---|
| `--tokens` | file token, mỗi dòng 1 cái |
| `--invite` | link / mã invite |
| `--rounds` | số vòng spam mỗi kênh |
| `--channels` | số kênh mỗi acc đánh |
| `--delay` | ms giãn cách giữa các acc |
| `--stats-channel` + `--bot-token` | gửi báo cáo về kênh |
| `--webhook` | gửi báo cáo qua webhook thay vì bot token |

Không truyền kênh báo cáo thì in bảng thống kê ra terminal.
Nội dung báo cáo: tổng / sống / chết token, join ok / fail, tin nhắn ok / fail, số lần 429, tổng thời gian.

Chạy bằng F5: chọn cấu hình "Raider (đa token)", sửa `args` trong `.vscode/launch.json`.

## 6. Quyền bot cần

Administrator (hoặc đủ bộ: Manage Channels, Manage Roles, Ban Members, Kick Members,
Manage Messages, Manage Nicknames, Manage Guild). Thiếu quyền thì lệnh báo lỗi chứ không chết im.

## 7. Cấu trúc

```
nuke-bot/
├─ .vscode/launch.json   F5 chọn Bot nuke / Raider
├─ .env.example
├─ src/
│  ├─ index.js      lệnh + xử lý message
│  ├─ actions.js    toàn bộ hành động nuke
│  ├─ stats.js      đếm + embed báo cáo + jsonl log
│  ├─ limiter.js    semaphore giới hạn request song song
│  ├─ state.js      lưu kênh thống kê
│  └─ raider.js     raid đa token (CLI riêng)
```
