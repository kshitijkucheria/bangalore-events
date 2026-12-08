from ingest.robots import RobotsRules

UA = "blr-events-bot/0.1 (personal)"

DISTRICT_LIKE = """
User-Agent: *
Allow: /
Disallow: /profile
Disallow: /*?
Disallow: /*test*

User-Agent: OtherBot
Disallow: /
"""


def test_wildcard_query_rule():
    r = RobotsRules(DISTRICT_LIKE, UA)
    assert r.allowed("https://x.in/events/music-in-bengaluru-book-tickets")
    assert not r.allowed("https://x.in/events/music?page=2")
    assert not r.allowed("https://x.in/events/my-test-event")
    assert not r.allowed("https://x.in/profile/me")


def test_dollar_anchor_and_longest_match():
    text = "User-agent: *\nDisallow: *?ref=eventpage$\nDisallow: /api/\nAllow: /api/v1/events/listing\n"
    r = RobotsRules(text, UA)
    assert not r.allowed("https://a.in/e/1?ref=eventpage")
    assert r.allowed("https://a.in/e/1?ref=eventpage_extra")
    assert not r.allowed("https://a.in/api/private")
    assert r.allowed("https://a.in/api/v1/events/listing?country=IN")


def test_specific_group_beats_star_and_crawl_delay():
    text = "User-agent: *\nDisallow: /\n\nUser-agent: blr-events-bot\nAllow: /\nCrawl-delay: 5\n"
    r = RobotsRules(text, UA)
    assert r.allowed("https://a.in/anything")
    assert r.crawl_delay == 5.0


def test_other_bots_rules_do_not_apply():
    text = "User-agent: ClaudeBot\nCrawl-delay: 10\nDisallow: /\n\nUser-agent: *\nDisallow: /manage/\n"
    r = RobotsRules(text, UA)
    assert r.allowed("https://a.in/bangalore/all")
    assert not r.allowed("https://a.in/manage/x")
    assert r.crawl_delay is None


def test_empty_disallow_and_no_rules():
    assert RobotsRules("User-agent: *\nDisallow:\n", UA).allowed("https://a.in/x")
    assert RobotsRules("", UA).allowed("https://a.in/x")


def test_repeated_groups_for_same_agent_are_combined():
    # Meetup-style: `User-agent: *` repeated, each with its own rules (RFC 9309 2.2.1).
    text = (
        "User-agent: *\nDisallow: /files/\n\n"
        "User-agent: *\nDisallow: /*&source=*\nCrawl-delay: 3\n\n"
        "User-agent: blr-events-bot\nDisallow: /private/\n\n"
        "User-agent: blr-events-bot\nDisallow: /secret/\n"
    )
    star = RobotsRules(text, "otherbot/1.0")
    assert not star.allowed("https://a.in/files/x")
    assert not star.allowed("https://a.in/find/?location=in&source=EVENTS")
    assert star.allowed("https://a.in/find/?location=in")
    assert star.crawl_delay == 3.0
    ours = RobotsRules(text, UA)
    assert not ours.allowed("https://a.in/private/x")
    assert not ours.allowed("https://a.in/secret/x")
    assert ours.allowed("https://a.in/files/x")
