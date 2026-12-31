# 拾光校园

学生用学号创建独立账号，登录后查看个人主页、记录每日打卡、挑战记忆翻牌、管理个人照片。访客可以直接试用，数据在刷新或退出体验后清空。四幅校园插画供所有人浏览。

![个人主页](docs/screens/home.png)

## 在本机运行

使用 Python 3.12、Node.js 24 和 pnpm 11.25.0。以下命令在项目根目录的两个终端执行。首次运行先用 `npm install -g pnpm@11.25.0` 安装 pnpm，已安装则跳过。

**终端一 · FastAPI**

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

macOS 和 Linux 把上面的 Python 路径换成 `.venv/bin/python`。第一次启动时自动创建 SQLite 库。接口测试页在 [Swagger UI](http://127.0.0.1:8000/docs)。

**终端二 · Vue**

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

打开 [本机网站](http://localhost:5173/)。开发服务器把 `/api` 转发到 8000 端口。注册时填写 6 至 16 位数字、昵称和 8 至 72 位密码。请使用虚构学号和专用测试密码。账号由应用自行管理，不对接学校教务系统。

## 项目结构

- `src/` 包含 Vue 3 组件、Hash 路由、Axios 请求和响应处理、游戏与日期逻辑。
- `backend/main.py` 提供 FastAPI 服务。SQLite、上传文件默认保存在 `data/`，生产环境用 `DATA_DIR` 指向持久卷。
- `drizzle/0000_campus.sql` 定义两个后端共用的表结构。两套部署的数据相互独立。
- `pnpm run build` 或 `pnpm run build:pages` 构建 Vue 静态资源，适合从 GitHub Pages 请求单独部署的 FastAPI。
- `worker/index.js` 是可选的 Sites 托管版入口，使用 D1 存储结构化数据、R2 保存照片。按[部署说明](docs/部署.md)配置自己的站点后，可执行 `pnpm run build:sites`。
- [实验报告与实际截图](docs/报告.md) · [接口与部署](docs/部署.md) · [演示和 Git 协作](docs/演示.md) · [插画清单](docs/插画.md)

## 重跑测试

在项目根目录运行 `pnpm test`。仅验证 Worker 的接口契约可用 `node tests/api.mjs --worker-only`。同时验证 FastAPI 时先在 8000 端口启动隔离的测试服务，令 `DATA_DIR` 指向测试目录，再运行 `node tests/api.mjs`。测试会创建虚构账号。

浏览器测试需要启动前后端，运行 `pnpm exec playwright install chromium` 和 `pnpm run test:ui`。也可将 `CHROME_PATH` 设置为本机 Chrome 的可执行文件路径。测试默认在本机运行，勿将测试指向真实用户数据库。
