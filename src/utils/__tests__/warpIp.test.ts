import { describe, expect, it } from "vitest";
import { isWarpIpv4, ownIpv4 } from "../warpIp";

describe("isWarpIpv4", () => {
  it("104.28.0.0/16 命中（含边界）", () => {
    expect(isWarpIpv4("104.28.0.1")).toBe(true);
    expect(isWarpIpv4("104.28.100.200")).toBe(true);
    expect(isWarpIpv4("104.28.255.255")).toBe(true);
    expect(isWarpIpv4(" 104.28.1.2 ")).toBe(true);
  });

  it("普通 VPS IP 不命中", () => {
    expect(isWarpIpv4("203.0.113.11")).toBe(false);
    expect(isWarpIpv4("96.47.230.30")).toBe(false);
    expect(isWarpIpv4("1.2.3.4")).toBe(false);
  });

  it("相邻段不命中（CDN 段与入口段不误杀）", () => {
    expect(isWarpIpv4("104.27.255.255")).toBe(false);
    expect(isWarpIpv4("104.29.0.1")).toBe(false);
    expect(isWarpIpv4("104.16.0.1")).toBe(false);
    expect(isWarpIpv4("162.159.192.1")).toBe(false);
    expect(isWarpIpv4("8.34.146.1")).toBe(false);
  });

  it("非法输入不命中", () => {
    expect(isWarpIpv4("")).toBe(false);
    expect(isWarpIpv4(null)).toBe(false);
    expect(isWarpIpv4(undefined)).toBe(false);
    expect(isWarpIpv4("104.28.1")).toBe(false);
    expect(isWarpIpv4("104.28.1.2.3")).toBe(false);
    expect(isWarpIpv4("104.28.300.1")).toBe(false);
    expect(isWarpIpv4("104.28.-1.2")).toBe(false);
    expect(isWarpIpv4("104.28.x.2")).toBe(false);
    expect(isWarpIpv4("::1")).toBe(false);
  });
});

describe("ownIpv4", () => {
  it("WARP 出口置空，真实 IP 原样保留", () => {
    expect(ownIpv4("104.28.100.200")).toBe("");
    expect(ownIpv4("203.0.113.11")).toBe("203.0.113.11");
    expect(ownIpv4("")).toBe("");
    expect(ownIpv4(null)).toBe("");
    expect(ownIpv4(undefined)).toBe("");
  });
});
