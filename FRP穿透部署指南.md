# FRP 穿透部署指南

## 🎯 架构说明

```
┌─────────────────┐
│   外网用户      │
└────────┬────────┘
         │ (访问 frp.yourdomain.com:port)
         │
┌────────▼────────┐
│  FRP 服务器     │ (公网服务器)
│  (中转流量)     │
└────────┬────────┘
         │ (内网穿透)
         │
┌────────▼────────────────────┐
│  您的服务器/NAS             │
│  ┌──────────────────────┐   │
│  │  Docker Compose      │   │
│  │  ├─ MongoDB          │   │
│  │  └─ Node.js App      │   │
│  │     (localhost:3000) │   │
│  └──────────────────────┘   │
└─────────────────────────────┘
```

## ✅ 已优化的配置

### 前端 API 调用方式

**原来的方式（不支持 FRP）**：
```javascript
const API_BASE_URL = 'http://localhost:3000/api';
```

**现在的方式（支持 FRP）**：
```javascript
const API_BASE_URL = '/api';
```

**优势**：
- ✅ 使用相对路径，自动适配任何域名和端口
- ✅ 无论通过 localhost、IP、域名、FRP 穿透访问，都能正确调用 API
- ✅ 无需修改代码即可切换访问方式

## 🚀 FRP 部署步骤

### 前置要求

- 一台公网服务器（用于 FRP 服务端）
- 您的内网服务器/NAS（用于 FRP 客户端）
- 一个域名（可选，但推荐）

### 步骤 1：在公网服务器上部署 FRP 服务端

#### 1.1 下载 FRP

```bash
# 创建目录
mkdir -p /opt/frp
cd /opt/frp

# 下载 FRP（选择对应的系统版本）
# Linux 64位
wget https://github.com/fatedier/frp/releases/download/v0.51.3/frp_0.51.3_linux_amd64.tar.gz
tar -xzf frp_0.51.3_linux_amd64.tar.gz

# 或者 Windows
# 从 https://github.com/fatedier/frp/releases 下载 Windows 版本
```

#### 1.2 配置 FRP 服务端

编辑 `frps.ini`：

```ini
[common]
# FRP 服务端监听端口
bind_port = 7000

# 用于客户端连接的端口
bind_udp_port = 7001

# 日志文件
log_file = ./frps.log
log_level = info
log_max_days = 3

# 仪表板端口（可选）
dashboard_port = 7500
dashboard_user = admin
dashboard_pwd = admin123

# 认证令牌（客户端连接时需要）
token = your_secure_token_here

# 最大连接数
max_pool_count = 50

# 允许的代理类型
allow_ports = 2000-3000,3001-4000,4001-5000,5001-6000,6001-7000,7001-8000,8001-9000,9001-10000

# 子域名主机
subdomain_host = yourdomain.com
```

#### 1.3 启动 FRP 服务端

```bash
# 前台运行（测试）
./frps -c frps.ini

# 后台运行（生产）
nohup ./frps -c frps.ini > frps.log 2>&1 &

# 或使用 systemd
sudo tee /etc/systemd/system/frps.service > /dev/null <<EOF
[Unit]
Description=FRP Server
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/frp
ExecStart=/opt/frp/frps -c /opt/frp/frps.ini
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable frps
sudo systemctl start frps
```

### 步骤 2：在内网服务器/NAS 上部署 FRP 客户端

#### 2.1 下载 FRP 客户端

```bash
# 在您的 NAS/服务器上
mkdir -p /volume1/frp  # 群晖路径，其他 NAS 调整路径
cd /volume1/frp

# 下载对应版本
wget https://github.com/fatedier/frp/releases/download/v0.51.3/frp_0.51.3_linux_amd64.tar.gz
tar -xzf frp_0.51.3_linux_amd64.tar.gz
```

#### 2.2 配置 FRP 客户端

编辑 `frpc.ini`：

```ini
[common]
# FRP 服务端地址和端口
server_addr = your_public_server_ip
server_port = 7000

# 认证令牌（必须与服务端一致）
token = your_secure_token_here

# 日志
log_file = ./frpc.log
log_level = info
log_max_days = 3

# 连接池大小
pool_count = 1

# 心跳间隔
heartbeat_interval = 30
heartbeat_timeout = 90

# 本地 IP（内网 IP）
local_ip = 127.0.0.1

# ============ 代理配置 ============

# HTTP 代理 - 问卷系统
[questionnaire_http]
type = http
local_port = 3000
custom_domains = questionnaire.yourdomain.com
# 或使用子域名
# subdomain = questionnaire

# TCP 代理 - MongoDB（可选，用于远程管理）
[questionnaire_mongodb]
type = tcp
local_port = 27017
remote_port = 27017
```

#### 2.3 启动 FRP 客户端

```bash
# 前台运行（测试）
./frpc -c frpc.ini

# 后台运行（生产）
nohup ./frpc -c frpc.ini > frpc.log 2>&1 &

# 或使用 systemd
sudo tee /etc/systemd/system/frpc.service > /dev/null <<EOF
[Unit]
Description=FRP Client
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/volume1/frp
ExecStart=/volume1/frp/frpc -c /volume1/frp/frpc.ini
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable frpc
sudo systemctl start frpc
```

### 步骤 3：配置域名 DNS

在您的域名 DNS 管理中添加：

```
A 记录：
questionnaire.yourdomain.com  ->  your_public_server_ip

或使用通配符（如果服务端配置了）：
*.yourdomain.com  ->  your_public_server_ip
```

### 步骤 4：验证连接

```bash
# 在公网服务器上
curl http://questionnaire.yourdomain.com:80/api/health

# 或在浏览器中访问
http://questionnaire.yourdomain.com/
```

## 🔒 安全配置

### 1. 使用强认证令牌

```ini
# frps.ini
token = $(openssl rand -base64 32)

# frpc.ini
token = 与服务端相同
```

### 2. 限制 FRP 服务端访问

```bash
# 防火墙规则（仅允许特定 IP）
sudo ufw allow from 192.168.1.0/24 to any port 7000
sudo ufw allow from 192.168.1.0/24 to any port 7001
```

### 3. 配置 HTTPS（推荐）

使用 Nginx 反向代理 + Let's Encrypt：

```nginx
server {
    listen 80;
    server_name questionnaire.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name questionnaire.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/questionnaire.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/questionnaire.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 📊 访问方式对比

| 访问方式 | URL | 说明 |
|---------|-----|------|
| 本地开发 | `http://localhost:3000` | 本地测试 |
| 局域网 | `http://192.168.1.100:3000` | 内网访问 |
| FRP 穿透 | `http://questionnaire.yourdomain.com` | 外网访问 |
| FRP + HTTPS | `https://questionnaire.yourdomain.com` | 安全外网访问 |

**所有方式都能正常工作，因为前端使用了相对路径！**

## 🛠️ 常用命令

### 查看 FRP 状态

```bash
# 查看进程
ps aux | grep frp

# 查看日志
tail -f frps.log
tail -f frpc.log

# 查看仪表板
http://your_server_ip:7500
# 用户名: admin
# 密码: admin123
```

### 重启 FRP

```bash
# 杀死进程
pkill -f frps
pkill -f frpc

# 重新启动
./frps -c frps.ini &
./frpc -c frpc.ini &
```

### 更新 FRP 版本

```bash
# 停止服务
systemctl stop frps
systemctl stop frpc

# 备份旧版本
mv frps frps.bak
mv frpc frpc.bak

# 下载新版本
wget https://github.com/fatedier/frp/releases/download/v0.52.0/frp_0.52.0_linux_amd64.tar.gz
tar -xzf frp_0.52.0_linux_amd64.tar.gz

# 启动新版本
systemctl start frps
systemctl start frpc
```

## 🐛 故障排查

### 问题 1：客户端无法连接到服务端

```bash
# 检查网络连接
ping your_public_server_ip

# 检查防火墙
sudo ufw status
sudo ufw allow 7000/tcp
sudo ufw allow 7001/udp

# 检查认证令牌是否一致
grep token frps.ini
grep token frpc.ini
```

### 问题 2：无法访问穿透的服务

```bash
# 检查客户端日志
tail -f frpc.log

# 检查服务端日志
tail -f frps.log

# 测试本地连接
curl http://localhost:3000/api/health

# 测试穿透连接
curl http://questionnaire.yourdomain.com/api/health
```

### 问题 3：DNS 解析失败

```bash
# 检查 DNS 记录
nslookup questionnaire.yourdomain.com
dig questionnaire.yourdomain.com

# 清除 DNS 缓存
sudo systemctl restart systemd-resolved
```

## 📈 性能优化

### 1. 调整连接池大小

```ini
[common]
pool_count = 10  # 根据并发数调整
```

### 2. 启用压缩

```ini
[common]
use_compression = true
```

### 3. 使用 QUIC 协议（更快）

```ini
[common]
protocol = quic
```

## 🔄 自动化部署脚本

创建 `deploy_frp.sh`：

```bash
#!/bin/bash

# 下载并安装 FRP
FRP_VERSION="0.51.3"
ARCH="linux_amd64"
FRP_URL="https://github.com/fatedier/frp/releases/download/v${FRP_VERSION}/frp_${FRP_VERSION}_${ARCH}.tar.gz"

mkdir -p /opt/frp
cd /opt/frp

wget $FRP_URL
tar -xzf frp_${FRP_VERSION}_${ARCH}.tar.gz
rm frp_${FRP_VERSION}_${ARCH}.tar.gz

# 设置权限
chmod +x frps frpc

# 创建 systemd 服务
sudo tee /etc/systemd/system/frps.service > /dev/null <<EOF
[Unit]
Description=FRP Server
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/frp
ExecStart=/opt/frp/frps -c /opt/frp/frps.ini
Restart=on-failure

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable frps
sudo systemctl start frps

echo "FRP 安装完成！"
```

## ✅ 部署检查清单

- [ ] 公网服务器已安装 FRP 服务端
- [ ] 内网服务器已安装 FRP 客户端
- [ ] frps.ini 和 frpc.ini 已配置
- [ ] 认证令牌一致
- [ ] 防火墙已开放必要端口
- [ ] DNS 记录已添加
- [ ] 可以访问 FRP 仪表板
- [ ] 可以通过穿透地址访问问卷系统
- [ ] API 调用正常
- [ ] 配置了 HTTPS（可选但推荐）

---

**现在您的问卷系统可以通过 FRP 穿透安全地暴露到外网了！**
