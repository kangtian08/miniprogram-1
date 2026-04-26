Page({
  data: {
    profileReady: false,
    profileSummary: "",
    lastReport: null
  },

  onShow() {
    const profile = wx.getStorageSync("student_profile");
    const report = wx.getStorageSync("english_last_report");
    this.setData({
      profileReady: Boolean(profile),
      profileSummary: profile ? `${profile.curriculum || "-"} | GPA ${profile.gpa ?? "-"}` : "",
      lastReport: report || null
    });
  },

  goCollect() {
    wx.navigateTo({ url: "/pages/collect/collect" });
  },

  goEnglish() {
    if (!this.data.profileReady) {
      wx.showToast({ title: "请先完成信息录入", icon: "none" });
      return;
    }
    wx.navigateTo({ url: "/pages/english/english" });
  },

  goSchoolMatch() {
    if (!this.data.profileReady) {
      wx.showToast({ title: "请先完成信息录入", icon: "none" });
      return;
    }
    wx.navigateTo({ url: "/pages/school-match/school-match" });
  }
});
