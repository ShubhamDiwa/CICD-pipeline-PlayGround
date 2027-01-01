import unittest
from queue_api import enqueue


class QueueTests(unittest.TestCase):
    def test_first_request(self):
        self.assertEqual(enqueue(0), 1)

    def test_preserves_previous_requests(self):
        self.assertEqual(enqueue(9), 10)
