import unittest
from unittest.mock import Mock, patch

from playwright.sync_api import sync_playwright
from scraper import scrape


class SourceRetryTests(unittest.TestCase):
    def test_truncated_and_missing_rejected(self):
        previous = {"best picture": 94, "best director": 83}
        with self.assertRaises(scrape.IncompleteSnapshotError):
            scrape._validate_source({"Best Picture": [{}] * 5, "Best Director": [{}] * 83}, previous)
        with self.assertRaises(scrape.IncompleteSnapshotError):
            scrape._validate_source({"Best Picture": [{}] * 94}, previous)
        scrape._validate_source({"Best Picture": [{}] * 90, "Best Director": [{}] * 80}, previous)

    def test_retry_uses_new_page_and_accepts_complete_data(self):
        first, second = Mock(), Mock()
        for page in (first, second):
            page.inner_text.return_value = "x" * 500
        context = Mock()
        context.new_page.side_effect = [first, second]
        expected = {"Best Picture": [{}] * 10}
        with patch.object(scrape, "expand_all_categories", side_effect=[scrape.IncompleteSnapshotError("truncated"), 1]), \
             patch.object(scrape, "extract_source_odds", return_value=expected), \
             patch.object(scrape.time, "sleep"):
            self.assertEqual(scrape._scrape_source(context, "users", "https://example.invalid", {"best picture": 10}), expected)
        first.close.assert_called_once()
        second.close.assert_called_once()

    def test_persistent_failure_never_returns_partial_data(self):
        context = Mock()
        context.new_page.return_value.inner_text.return_value = "x" * 500
        with patch.object(scrape, "expand_all_categories", return_value=0), \
             patch.object(scrape, "extract_source_odds", return_value={"Best Picture": [{}] * 5}), \
             patch.object(scrape.time, "sleep"):
            with self.assertRaises(scrape.IncompleteSnapshotError):
                scrape._scrape_source(context, "users", "https://example.invalid", {"best picture": 10})
        self.assertEqual(context.new_page.call_count, 2)


class ExpandControlsTests(unittest.TestCase):
    def test_award_button_not_contender_detail_button(self):
        fixture = """
        <section data-component="predictions-award-item">
          <h2>Best Picture</h2>
          <div data-component="predictions-contestant-item"></div>
          <div data-alias="expand__show-button">
            <button onclick="this.closest('section').insertAdjacentHTML('beforeend', '<div data-component=predictions-contestant-item></div>')">See All</button>
          </div>
          <div data-component="predictions-contestant-item">
            <div data-alias="expand__show-button"><button onclick="window.wrongClicked = true">See All</button></div>
          </div>
        </section>
        """
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page()
            page.set_content(fixture)
            self.assertEqual(scrape.expand_all_categories(page), 1)
            self.assertEqual(page.locator('[data-component="predictions-contestant-item"]').count(), 3)
            self.assertFalse(page.evaluate("Boolean(window.wrongClicked)"))
            browser.close()


if __name__ == "__main__":
    unittest.main()
