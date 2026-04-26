const EXPORT_VERSION = 1;

const CURRICULA = ["IB", "AP", "A-Level", "高考", "其他"];

const COUNTRY_OPTIONS = [
  { code: "US", label: "美国 US" },
  { code: "UK", label: "英国 UK" },
  { code: "CA", label: "加拿大 CA" },
  { code: "AU", label: "澳大利亚 AU" },
  { code: "NZ", label: "新西兰 NZ" },
  { code: "SG", label: "新加坡 SG" },
  { code: "HK", label: "中国香港 HK" },
  { code: "MO", label: "中国澳门 MO" },
  { code: "TW", label: "中国台湾 TW" },
  { code: "JP", label: "日本 JP" },
  { code: "KR", label: "韩国 KR" },
  { code: "DE", label: "德国 DE" },
  { code: "FR", label: "法国 FR" },
  { code: "NL", label: "荷兰 NL" },
  { code: "CH", label: "瑞士 CH" },
  { code: "IE", label: "爱尔兰 IE" },
  { code: "OTHER", label: "其他（下方填代码）" },
];

const MAJORS = [
  "Engineering",
  "Business",
  "Computer Science",
  "Data Science",
  "Economics",
  "Arts & Design",
  "Biology",
  "Psychology",
  "Education",
  "Other",
];

const INTERESTS = [
  "科研",
  "竞赛",
  "实习",
  "创业",
  "社团领导",
  "志愿服务",
  "体育",
  "艺术",
  "Other",
];

const BUDGET_LABELS = [
  "30 万元以下 / 年",
  "30 万 – 60 万元 / 年",
  "60 万 – 90 万元 / 年",
  "90 万元以上 / 年",
];
const BUDGET_CNY = [200000, 450000, 750000, 1200000];

function splitCsv(s) {
  return String(s || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

function buildTargetCountries(selected, countryOther) {
  const fromList = selected.filter((c) => c !== "OTHER");
  const extra =
    selected.includes("OTHER") && countryOther.trim()
      ? splitCsv(countryOther).map((x) => x.toUpperCase())
      : [];
  return [...fromList, ...extra];
}

Page({
  data: {
    gpa: "3.5",
    curricula: CURRICULA,
    curriculumIndex: 0,
    toefl: "",
    ielts: "",
    sat: "",
    act: "",
    countryOptions: [],
    selectedCountries: ["US"],
    countryOther: "",
    hasOtherCountry: false,
    majors: MAJORS,
    majorIndex: 0,
    majorOther: "",
    majorIsOther: false,
    interests: INTERESTS,
    interestIndex: 0,
    interestOther: "",
    interestIsOther: false,
    budgetLabels: BUDGET_LABELS,
    budgetIndex: 1,
    showJson: false,
    jsonPreview: "",
  },

  onLoad() {
    this.syncCountryChecks(["US"]);
  },

  syncCountryChecks(selected) {
    const opts = COUNTRY_OPTIONS.map((o) => ({
      ...o,
      checked: selected.indexOf(o.code) >= 0,
    }));
    this.setData({
      countryOptions: opts,
      selectedCountries: selected,
      hasOtherCountry: selected.indexOf("OTHER") >= 0,
    });
  },

  onGpa(e) {
    this.setData({ gpa: e.detail.value });
  },
  onCurriculumPick(e) {
    this.setData({ curriculumIndex: Number(e.detail.value) });
  },
  onToefl(e) {
    this.setData({ toefl: e.detail.value });
  },
  onIelts(e) {
    this.setData({ ielts: e.detail.value });
  },
  onSat(e) {
    this.setData({ sat: e.detail.value });
  },
  onAct(e) {
    this.setData({ act: e.detail.value });
  },
  onCountriesChange(e) {
    const sel = e.detail.value || [];
    this.syncCountryChecks(sel);
  },
  onCountryOther(e) {
    this.setData({ countryOther: e.detail.value });
  },
  onMajorPick(e) {
    const idx = Number(e.detail.value);
    this.setData({
      majorIndex: idx,
      majorIsOther: MAJORS[idx] === "Other",
    });
  },
  onMajorOther(e) {
    this.setData({ majorOther: e.detail.value });
  },
  onInterestPick(e) {
    const idx = Number(e.detail.value);
    this.setData({
      interestIndex: idx,
      interestIsOther: INTERESTS[idx] === "Other",
    });
  },
  onInterestOther(e) {
    this.setData({ interestOther: e.detail.value });
  },
  onBudgetPick(e) {
    this.setData({ budgetIndex: Number(e.detail.value) });
  },

  validate() {
    const gpa = parseFloat(this.data.gpa);
    if (Number.isNaN(gpa) || gpa < 0 || gpa > 4) {
      wx.showToast({ title: "GPA 请填 0～4", icon: "none" });
      return null;
    }
    const countries = buildTargetCountries(this.data.selectedCountries, this.data.countryOther);
    if (!countries.length) {
      wx.showToast({ title: "请至少选一个国家", icon: "none" });
      return null;
    }
    if (this.data.selectedCountries.indexOf("OTHER") >= 0 && !splitCsv(this.data.countryOther).length) {
      wx.showToast({ title: "请填写其他国家代码", icon: "none" });
      return null;
    }
    const major = MAJORS[this.data.majorIndex];
    const targetMajors = major === "Other" ? splitCsv(this.data.majorOther) : [major];
    if (!targetMajors.length) {
      wx.showToast({ title: "请填写专业", icon: "none" });
      return null;
    }
    const interest = INTERESTS[this.data.interestIndex];
    const activities = interest === "Other" ? splitCsv(this.data.interestOther) : [interest];
    if (!activities.length) {
      wx.showToast({ title: "请填写活动兴趣", icon: "none" });
      return null;
    }

    const curriculum = CURRICULA[this.data.curriculumIndex];
    const toefl = this.data.toefl === "" ? null : parseInt(this.data.toefl, 10);
    const ielts = this.data.ielts === "" ? null : parseFloat(this.data.ielts);
    const sat = this.data.sat === "" ? null : parseInt(this.data.sat, 10);
    const act = this.data.act === "" ? null : parseInt(this.data.act, 10);

    if (toefl != null && (toefl < 0 || toefl > 120)) {
      wx.showToast({ title: "托福范围 0～120", icon: "none" });
      return null;
    }
    if (ielts != null && (ielts < 0 || ielts > 9)) {
      wx.showToast({ title: "雅思范围 0～9", icon: "none" });
      return null;
    }

    return {
      gpa,
      curriculum,
      toefl: Number.isFinite(toefl) ? toefl : null,
      ielts: Number.isFinite(ielts) ? ielts : null,
      sat: Number.isFinite(sat) ? sat : null,
      act: Number.isFinite(act) ? act : null,
      targetCountries: countries,
      targetMajors,
      activities,
      budget: BUDGET_CNY[this.data.budgetIndex],
    };
  },

  buildEnvelope() {
    const studentProfile = this.validate();
    if (!studentProfile) return null;
    return {
      schoolAdvisorExportVersion: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      studentProfile,
    };
  },

  onCopyJson() {
    const env = this.buildEnvelope();
    if (!env) return;
    const text = JSON.stringify(env);
    wx.setClipboardData({
      data: text,
      success: () => {
        wx.showToast({ title: "已复制，可发给顾问", icon: "success" });
      },
    });
  },

  onPreview() {
    const env = this.buildEnvelope();
    if (!env) return;
    this.setData({
      showJson: true,
      jsonPreview: JSON.stringify(env, null, 2),
    });
  },

  onSaveProfile() {
    const env = this.buildEnvelope();
    if (!env) return;
    wx.setStorageSync("student_profile", env.studentProfile);
    wx.showToast({ title: "已保存，可去英语测试", icon: "success" });
  }
});
