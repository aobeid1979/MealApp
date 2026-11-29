import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "localhost",
    "127.0.0.1",
    "192.168.1.206",
    "192.168.50.206",
    "172.20.10.13"
  ]
};

export default nextConfig;
