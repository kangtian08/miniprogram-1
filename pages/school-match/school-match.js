function getApiBase() {
  const app = getApp();
  return (app.globalData && app.globalData.apiBase) || "http://192.168.8.101:3001";
}

function request(path, method = "GET", data = {}, token = "") {
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${getApiBase()}${path}`,
      method,
      data,
      timeout: 10000,
      header: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
          return;
        }
        reject(new Error(`HTTP_${res.statusCode}`));
      },
      fail: (err) => reject(new Error(err?.errMsg || "NETWORK_FAIL"))
    });
  });
}

Page({
  data: {
    loading: false,
    token: "",
    report: null,
    status: "请先登录后生成匹配报告"
  },

  async onLogin() {
    this.setData({ loading: true });
    try {
      const res = await request("/api/v1/auth/login", "POST", {
        account: "student_001",
        password: "demo-pass"
      });
      this.setData({ token: res.access_token || "", status: "登录成功，可生成匹配报告" });
    } catch (err) {
      this.setData({ status: `登录失败：${err.message}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  async onGenerate() {
    if (!this.data.token) {
      wx.showToast({ title: "请先登录", icon: "none" });
      return;
    }
    const profile = wx.getStorageSync("student_profile");
    if (!profile) {
      wx.showToast({ title: "请先完成信息录入", icon: "none" });
      return;
    }
    this.setData({ loading: true, status: "正在生成学校匹配报告..." });
    try {
      const report = await request("/api/v1/school-match/report", "POST", profile, this.data.token);
      const normalizeGroup = (items) =>
        (items || []).map((item) => ({
          ...item,
          reasons_text: Array.isArray(item.reasons) ? item.reasons.join("；") : ""
        }));
      const reportView = {
        ...report,
        groups: {
          reach: normalizeGroup(report?.groups?.reach),
          match: normalizeGroup(report?.groups?.match),
          safety: normalizeGroup(report?.groups?.safety)
        }
      };
      this.setData({ report: reportView, status: "匹配报告生成完成" });
    } catch (err) {
      this.setData({ status: `生成失败：${err.message}` });
    } finally {
      this.setData({ loading: false });
    }
  }
});
