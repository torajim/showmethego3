import io
import json
import sys
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import fetch_schools as fs  # noqa: E402


class SchoolsTest(unittest.TestCase):
    def test_num(self):
        self.assertEqual(fs.num("940(15)"), 940)
        self.assertEqual(fs.num("  18.9"), 18.9)
        self.assertEqual(fs.num(31), 31)
        self.assertIsNone(fs.num(""))
        self.assertIsNone(fs.num(None))

    def test_merge(self):
        base = {"SCHUL_CODE": "S1", "SCHUL_NM": "가나고등학교", "HS_KND_SC_NM": "자율고등학교", "FOND_SC_CODE": "사립",
                "COEDU_SC_CODE": "남녀공학", "SCHUL_RDNMA": "경기도 용인시 수지구 ", "LTTUD": 37.3, "LGTUD": 127.1,
                "HMPG_ADRES": "", "ABSCH_YN": "N", "CLOSE_YN": "N", "DGHT_SC_CODE": "주간"}
        closed = {**base, "SCHUL_CODE": "S2", "ABSCH_YN": "Y"}
        night = {**base, "SCHUL_CODE": "S3", "DGHT_SC_CODE": "야간"}
        rows = {
            "0": [base, closed, night],
            "09": [{"SCHUL_CODE": "S1", "COL_S_SUM": 900, "COL_S1": 300, "COL_S2": 310, "COL_S3": 290,
                    "COL_C_SUM": 30, "COL_SUM": 30.0, "TEACH_CNT": 60, "TEACH_CAL": 15.0}],
            "10": [{"SCHUL_CODE": "S1", "MVIN_SUM": 12, "MVT_SUM": 20}],
            "56": [{"SCHUL_CODE": "S1", "CREAT_EXPER_ACT_CCCLU_FGR": 30, "STDNT_SLCTL_CCCLU_FGR": 12}],
        }
        out = fs.merge("gyeonggi", "용인시 수지구", "04", rows)
        self.assertEqual(len(out), 1)
        s = out[0]
        self.assertEqual(s["kind"], "자율고")
        self.assertEqual(s["level"], "high")
        self.assertEqual(s["addr"], "경기도 용인시 수지구")
        self.assertIsNone(s["url"])
        self.assertEqual(s["byGrade"], [300, 310, 290])
        self.assertEqual(s["clubs"], 42)
        self.assertEqual((s["moveIn"], s["moveOut"]), (12, 20))

    def test_merge_missing_details(self):
        base = {"SCHUL_CODE": "S9", "SCHUL_NM": "다라중학교", "ABSCH_YN": "N", "CLOSE_YN": "N"}
        s = fs.merge("seoul", "강남구", "03", {"0": [base]})[0]
        self.assertIsNone(s["kind"])
        self.assertIsNone(s["students"])
        self.assertIsNone(s["clubs"])

    def test_no_key(self):
        import os
        from unittest import mock
        env = {k: v for k, v in os.environ.items() if k not in ("SCHOOLINFO_API_KEY", "GITHUB_ACTIONS")}
        with mock.patch.dict(os.environ, env, clear=True):
            self.assertEqual(fs.main([]), 0)  # 로컬에서는 조용히 건너뜀
            os.environ["GITHUB_ACTIONS"] = "true"
            self.assertEqual(fs.main([]), 1)  # Actions에서는 실패로 표시

    def call(self, responses):
        """responses: 요청을 받아 dict(정상 응답)나 (상태 코드, 본문)을 돌려주는 함수. 보낸 요청 목록도 함께 준다."""
        sent = []

        def fake(req, timeout=None):
            sent.append(req)
            r = responses(req)
            if isinstance(r, tuple):
                raise urllib.error.HTTPError(req.full_url, r[0], "Bad Request", {}, io.BytesIO(r[1].encode()))
            return io.BytesIO(json.dumps(r).encode())

        err = io.StringIO()
        with mock.patch.object(fs, "METHODS", ["POST", "GET"]), mock.patch.object(fs.time, "sleep"), \
                mock.patch.object(fs.urllib.request, "urlopen", fake), mock.patch.object(sys, "stderr", err):
            try:
                out = [fs.call("k+e/y", "0", "11", "11110", "03", 2026) for _ in range(2)]
            except RuntimeError as e:
                out = e
        return out, sent, err.getvalue()

    def test_call_falls_back_to_get(self):
        ok = {"resultCode": "success", "list": [{"SCHUL_CODE": "S1"}]}
        out, sent, err = self.call(lambda q: (400, "POST 안 됨") if q.get_method() == "POST" else ok)
        self.assertEqual(out, [ok["list"]] * 2)
        self.assertEqual([q.get_method() for q in sent], ["POST", "GET", "GET"])
        self.assertIn("POST 안 됨", err)

    def test_call_reports_reason_without_key(self):
        out, sent, _ = self.call(lambda q: (400, "<h1>인증키 오류</h1> k+e/y k%2Be%2Fy"))
        self.assertIsInstance(out, fs.Rejected)
        self.assertIn("인증키 오류", str(out))
        self.assertNotIn("k+e/y", str(out))
        self.assertNotIn("k%2Be%2Fy", str(out))
        self.assertEqual(len(sent), 2)  # 거절은 기다렸다 재시도하지 않음

    def test_call_retries_server_error(self):
        out, sent, _ = self.call(lambda q: (503, "점검 중"))
        self.assertIsInstance(out, RuntimeError)
        self.assertEqual(len(sent), 3)

    def test_main_skips_half_empty_year(self):
        import os
        import tempfile
        rows = lambda n: [{"students": n, "name": str(i)} for i in range(600)]  # noqa: E731
        with tempfile.TemporaryDirectory() as d, \
                mock.patch.dict(os.environ, {"SCHOOLINFO_API_KEY": "k"}), \
                mock.patch.object(fs, "ROOT", Path(d)), mock.patch.object(fs, "OUT", Path(d) / "s.json"), \
                mock.patch.object(fs, "collect", lambda key, year: rows(None if year == fs.datetime.now(fs.KST).year else 10)):
            self.assertEqual(fs.main([]), 0)
            doc = json.loads((Path(d) / "s.json").read_text())
            self.assertEqual(doc["pbanYear"], fs.datetime.now(fs.KST).year - 1)
            self.assertEqual(doc["schools"][0]["students"], 10)


if __name__ == "__main__":
    unittest.main()
