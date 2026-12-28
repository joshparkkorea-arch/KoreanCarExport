import json
import unittest
from sync_catalog import car_from_html, image_url, fetch, SafeRedirect

class PublicCatalogTests(unittest.TestCase):
    def test_json_only_extraction(self):
        car={"hash_id":"sample","detail_info":{"inspection_records":None}}
        line="b8:"+json.dumps(["$","component",None,{"car":car}])
        html="<script>self.__next_f.push("+json.dumps([1,line])+")</script>"
        self.assertEqual(car_from_html(html),car)

    def test_executable_input_is_not_evaluated(self):
        with self.assertRaises(ValueError):
            car_from_html('<script>self.__next_f.push(process.exit())</script>')

    def test_unapproved_host_rejected_before_request(self):
        for url in ["http://127.0.0.1:3000", "https://example.com", "file:///etc/passwd"]:
            with self.assertRaises(ValueError): fetch(url)

    def test_unapproved_photo_origin_rejected(self):
        for url in ["https://localhost/media/cars/a.jpg","https://prnd-car-purchase.s3.ap-northeast-2.amazonaws.com.evil.test/media/cars/a.jpg"]:
            with self.assertRaises(ValueError): image_url(url)

    def test_redirect_does_not_expand_origin_allowlist(self):
        with self.assertRaises(ValueError):
            SafeRedirect().redirect_request(None,None,302,"",{},"http://169.254.169.254/latest/meta-data")

if __name__ == '__main__': unittest.main()
