"""AI Coffee Recommendation Assistant & AI Business Analytics Engine.

Supports:
1. Google Gemini API via backend environment variable (GEMINI_API_KEY) — never exposed to frontend.
2. Automatic Rule-Based Multi-Factor Scoring & Natural Language Insights Fallback when no API key is set.
"""

from __future__ import annotations

import json
import sqlite3
import urllib.error
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from typing import Any

from backend.config import settings


def _call_gemini_json(prompt: str) -> dict[str, Any] | None:
    """Call Google Gemini generateContent REST API requesting JSON output."""
    if not settings.GEMINI_API_KEY:
        return None

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.35,
            "responseMimeType": "application/json",
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        candidates = body.get("candidates", [])
        if not candidates:
            return None
        text = candidates[0]["content"]["parts"][0]["text"]
        return json.loads(text)
    except (urllib.error.URLError, TimeoutError, KeyError, IndexError, json.JSONDecodeError):
        return None


def recommend_coffee(conn: sqlite3.Connection, prefs: dict[str, Any]) -> dict[str, Any]:
    """Recommend coffees from actual available menu products based on user preferences."""
    rows = conn.execute(
        """
        SELECT p.*, c.name AS category_name
        FROM products p
        JOIN categories c ON p.category_id = c.id
        WHERE p.is_available = 1
        ORDER BY p.is_bestseller DESC, p.price_pkr ASC
        """
    ).fetchall()
    products = [dict(r) for r in rows]

    temp_pref = str(prefs.get("temperature", "either")).lower()      # hot | cold | either
    strength_pref = str(prefs.get("strength", "medium")).lower()     # mild | medium | strong
    sweet_pref = str(prefs.get("sweetness", "medium")).lower()       # low | medium | sweet
    milk_pref = str(prefs.get("milk", "either")).lower()             # milk | black | either
    flavor_pref = str(prefs.get("flavor", "any")).lower()            # bold | sweet | creamy | chocolatey | spiced | fruity | any
    budget = int(prefs.get("budget_pkr") or 1000)

    scored: list[tuple[float, dict[str, Any], list[str]]] = []
    for p in products:
        score = 0.0
        reasons: list[str] = []

        # Temperature match
        if temp_pref == "hot":
            if p["hot_available"]:
                score += 25
                reasons.append("served piping hot")
            else:
                score -= 30
        elif temp_pref == "cold":
            if p["cold_available"]:
                score += 25
                reasons.append("available iced or chilled")
            else:
                score -= 30
        else:
            score += 10

        # Strength match
        if p["strength_level"] == strength_pref:
            score += 20
            reasons.append(f"matches your {strength_pref} roast intensity")
        elif abs(
            {"mild": 0, "medium": 1, "strong": 2}.get(p["strength_level"], 1)
            - {"mild": 0, "medium": 1, "strong": 2}.get(strength_pref, 1)
        ) == 1:
            score += 8

        # Sweetness match
        if p["sweetness_level"] == sweet_pref:
            score += 18
            reasons.append(
                "naturally low-sugar balance" if sweet_pref == "low"
                else f"delivers your preferred {sweet_pref} sweetness"
            )
        elif p["sweetness_level"] == "medium":
            score += 6

        # Milk vs Black match
        if milk_pref == "milk":
            if p["milk_based"]:
                score += 20
                reasons.append("crafted with silky textured milk")
            else:
                score -= 22
        elif milk_pref == "black":
            if not p["milk_based"]:
                score += 22
                reasons.append("pure black brew without dairy")
            else:
                score -= 22
        else:
            score += 8

        # Flavor profile match
        if flavor_pref != "any":
            if p["flavor_profile"] == flavor_pref:
                score += 24
                reasons.append(f"highlights {flavor_pref} tasting notes")
            elif flavor_pref == "sweet" and p["flavor_profile"] in ("creamy", "chocolatey"):
                score += 10
            elif flavor_pref == "bold" and p["flavor_profile"] in ("spiced", "balanced"):
                score += 8

        # Budget match (PKR)
        if p["price_pkr"] <= budget:
            score += 18
            reasons.append(f"within your PKR {budget} budget at PKR {p['price_pkr']}")
        else:
            over = p["price_pkr"] - budget
            score -= min(30, over / 15.0)

        if p["is_bestseller"]:
            score += 4

        scored.append((score, p, reasons))

    scored.sort(key=lambda item: item[0], reverse=True)
    top_matches = scored[:3]

    recommendations = []
    for rank_idx, (score, p, reasons) in enumerate(top_matches, start=1):
        reason_text = (
            f"Recommended #{rank_idx} because it is " + ", ".join(reasons[:3]) + "."
            if reasons
            else f"A balanced house pick from our {p['category_name']} collection."
        )
        recommendations.append({
            "product_id": p["id"],
            "name": p["name"],
            "category_name": p["category_name"],
            "price_pkr": p["price_pkr"],
            "image_url": p["image_url"],
            "hot_available": bool(p["hot_available"]),
            "cold_available": bool(p["cold_available"]),
            "sizes": json.loads(p["sizes_json"]),
            "flavor_profile": p["flavor_profile"],
            "match_score": max(62, min(99, int(round(score)))),
            "explanation": reason_text,
            "recommended_temp": (
                "Cold" if (temp_pref == "cold" and p["cold_available"])
                else ("Hot" if p["hot_available"] else "Cold")
            ),
        })

    # Suggest a personalized 2-in-1 Signature Cup pairing
    flavor_candidates = [
        item for item in scored if item[1]["is_signature_flavor"]
    ]
    pair_primary = flavor_candidates[0][1]["name"] if flavor_candidates else "Royal Spanish Latte"
    pair_secondary = (
        flavor_candidates[1][1]["name"]
        if len(flavor_candidates) > 1
        else "Belgian Dark Mocha"
    )
    signature_pairing = {
        "primary_flavor": pair_primary,
        "secondary_flavor": pair_secondary,
        "temperature": "Cold" if temp_pref == "cold" else "Hot",
        "reason": (
            f"Pair {pair_primary} with {pair_secondary} in our 2-in-1 Signature Cup "
            "to enjoy both of your top flavor profiles in a single stacked cup."
        ),
    }

    ai_mode = "rule-based-demo"
    ai_summary = (
        "Analyzed your taste profile across temperature, roast intensity, sweetness, "
        "milk texture, flavor notes, and PKR budget using our multi-factor coffee matching engine."
    )

    # Upgrade explanations with Gemini when API key is configured
    if settings.gemini_configured and recommendations:
        menu_brief = [
            {
                "id": r["product_id"],
                "name": r["name"],
                "category": r["category_name"],
                "price_pkr": r["price_pkr"],
                "flavor": r["flavor_profile"],
            }
            for r in recommendations
        ]
        gemini_prompt = (
            "You are the head AI barista at THE COFFEE CORNER, a luxury vintage café in Lahore.\n"
            f"Customer preferences: {json.dumps(prefs)}\n"
            f"Top matched real menu items (use ONLY these exact product_id values): {json.dumps(menu_brief)}\n"
            "Return valid JSON with keys:\n"
            '- "summary": 1 warm, concise sentence explaining the overall tasting curation.\n'
            '- "explanations": object mapping string(product_id) to a 1-sentence personalized explanation.\n'
            '- "pairing_reason": 1 sentence explaining why pairing the top two flavors in a 2-in-1 Signature Cup works well.'
        )
        gemini_res = _call_gemini_json(gemini_prompt)
        if isinstance(gemini_res, dict):
            ai_mode = "gemini"
            if isinstance(gemini_res.get("summary"), str) and gemini_res["summary"].strip():
                ai_summary = gemini_res["summary"].strip()
            exp_map = gemini_res.get("explanations") or {}
            for rec in recommendations:
                custom_exp = exp_map.get(str(rec["product_id"]))
                if isinstance(custom_exp, str) and custom_exp.strip():
                    rec["explanation"] = custom_exp.strip()
            if isinstance(gemini_res.get("pairing_reason"), str) and gemini_res["pairing_reason"].strip():
                signature_pairing["reason"] = gemini_res["pairing_reason"].strip()

    return {
        "mode": ai_mode,
        "mode_label": (
            f"Google Gemini AI ({settings.GEMINI_MODEL})"
            if ai_mode == "gemini"
            else "Rule-Based AI Demo Mode (No API Key Required)"
        ),
        "summary": ai_summary,
        "recommendations": recommendations,
        "signature_pairing": signature_pairing,
    }


def compute_business_analytics(conn: sqlite3.Connection, scope: str = "all") -> dict[str, Any]:
    """Compute real business analytics from stored orders and generate AI insights."""
    where_clause = "WHERE o.status != 'Rejected'"
    if scope == "real":
        where_clause += " AND o.is_demo = 0"
    elif scope == "demo":
        where_clause += " AND o.is_demo = 1"

    order_rows = conn.execute(
        f"""
        SELECT o.id, o.order_code, o.total_pkr, o.status, o.is_demo, o.created_at
        FROM orders o
        {where_clause}
        ORDER BY o.created_at ASC
        """
    ).fetchall()

    item_rows = conn.execute(
        f"""
        SELECT oi.*, o.created_at, o.is_demo
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        {where_clause}
        """
    ).fetchall()

    total_orders = len(order_rows)
    total_revenue_pkr = sum(r["total_pkr"] for r in order_rows)
    demo_orders_count = sum(1 for r in order_rows if r["is_demo"] == 1)
    real_orders_count = sum(1 for r in order_rows if r["is_demo"] == 0)

    now = datetime.now()
    today_str = now.strftime("%Y-%m-%d")
    week_ago = (now - timedelta(days=6)).strftime("%Y-%m-%d")

    daily_sales_pkr = 0
    weekly_sales_pkr = 0
    daily_trend_map: dict[str, int] = defaultdict(int)
    hourly_counts: dict[int, int] = defaultdict(int)

    for r in order_rows:
        ts_str = r["created_at"]
        date_part = ts_str[:10]
        if date_part == today_str:
            daily_sales_pkr += r["total_pkr"]
        if date_part >= week_ago:
            weekly_sales_pkr += r["total_pkr"]
        daily_trend_map[date_part] += r["total_pkr"]
        try:
            hour = int(ts_str[11:13])
            hourly_counts[hour] += 1
        except (ValueError, IndexError):
            pass

    coffee_counts: Counter[str] = Counter()
    flavor_counts: Counter[str] = Counter()
    combo_counts: Counter[str] = Counter()
    temp_counts: Counter[str] = Counter()

    for item in item_rows:
        qty = int(item["quantity"])
        coffee_counts[item["item_name"]] += qty
        flavor_counts[item["primary_flavor"]] += qty
        if item["secondary_flavor"]:
            flavor_counts[item["secondary_flavor"]] += qty
            pair_label = f"{item['primary_flavor']} + {item['secondary_flavor']}"
            combo_counts[pair_label] += qty
        temp_counts[item["temperature"]] += qty

    most_popular_coffee = coffee_counts.most_common(1)[0] if coffee_counts else ("No orders yet", 0)
    top_flavors = [{"name": k, "count": v} for k, v in flavor_counts.most_common(6)]
    top_combos = [{"combo": k, "count": v} for k, v in combo_counts.most_common(5)]
    top_coffees = [{"name": k, "count": v} for k, v in coffee_counts.most_common(6)]

    peak_hours_sorted = sorted(hourly_counts.items(), key=lambda kv: kv[1], reverse=True)
    peak_hour_label = (
        f"{peak_hours_sorted[0][0]:02d}:00 - {(peak_hours_sorted[0][0] + 1) % 24:02d}:00"
        if peak_hours_sorted
        else "N/A"
    )
    hourly_series = [
        {"hour": f"{h:02d}:00", "orders": hourly_counts.get(h, 0)}
        for h in range(8, 24)
    ]
    daily_series = [
        {"date": d, "revenue_pkr": daily_trend_map[d]}
        for d in sorted(daily_trend_map.keys())[-7:]
    ]

    # Build grounded, data-driven insights strictly from computed database numbers
    insights: list[str] = []
    if total_orders == 0:
        insights.append("No orders exist in the selected scope yet. Place an order to unlock live AI trends.")
    else:
        insights.append(
            f"{most_popular_coffee[0]} is currently your most popular selection with {most_popular_coffee[1]} cup(s) ordered."
        )
        if flavor_counts:
            top_f, top_fc = flavor_counts.most_common(1)[0]
            insights.append(
                f"{top_f} leads flavor demand ({top_fc} selection(s)); keep extra espresso & syrup stock ready."
            )
        hot_c = temp_counts.get("Hot", 0)
        cold_c = temp_counts.get("Cold", 0)
        if cold_c > hot_c:
            insights.append(
                f"Cold & iced beverages lead demand ({cold_c} Cold vs {hot_c} Hot cups) — consider prepping extra cold brew & ice batches."
            )
        elif hot_c > cold_c:
            insights.append(
                f"Hot artisan drinks lead demand ({hot_c} Hot vs {cold_c} Cold cups) — prioritize steamed milk and roast bean prep."
            )
        else:
            insights.append(
                f"Hot and cold orders are evenly balanced ({hot_c} Hot, {cold_c} Cold cups)."
            )
        if top_combos:
            insights.append(
                f"Top 2-in-1 Signature Cup pairing: {top_combos[0]['combo']} ({top_combos[0]['count']} order(s))."
            )
        if peak_hours_sorted:
            insights.append(
                f"Peak ordering window is {peak_hour_label} ({peak_hours_sorted[0][1]} order(s) recorded)."
            )

    ai_mode = "rule-based-demo"
    if settings.gemini_configured and total_orders > 0:
        metrics_snapshot = {
            "scope": scope,
            "total_orders": total_orders,
            "total_revenue_pkr": total_revenue_pkr,
            "most_popular_coffee": {"name": most_popular_coffee[0], "cups": most_popular_coffee[1]},
            "top_flavors": top_flavors[:4],
            "top_2in1_combos": top_combos[:3],
            "temperature_split": dict(temp_counts),
            "peak_hour": peak_hour_label,
        }
        prompt = (
            "You are an AI retail coffee analyst for THE COFFEE CORNER.\n"
            f"Analyze ONLY these exact database-computed metrics (do not invent any numbers): {json.dumps(metrics_snapshot)}\n"
            'Return JSON with key "insights": an array of 4 concise, actionable business insight strings.'
        )
        gem = _call_gemini_json(prompt)
        if isinstance(gem, dict) and isinstance(gem.get("insights"), list):
            clean = [str(x).strip() for x in gem["insights"] if str(x).strip()]
            if clean:
                insights = clean[:5]
                ai_mode = "gemini"

    return {
        "scope": scope,
        "data_breakdown": {
            "total_orders": total_orders,
            "demo_orders": demo_orders_count,
            "real_orders": real_orders_count,
        },
        "kpis": {
            "total_orders": total_orders,
            "total_revenue_pkr": total_revenue_pkr,
            "daily_sales_pkr": daily_sales_pkr,
            "weekly_sales_pkr": weekly_sales_pkr,
            "avg_order_pkr": round(total_revenue_pkr / total_orders) if total_orders else 0,
            "most_popular_coffee": most_popular_coffee[0],
            "most_popular_cups": most_popular_coffee[1],
            "peak_hour": peak_hour_label,
        },
        "temperature_split": {
            "Hot": temp_counts.get("Hot", 0),
            "Cold": temp_counts.get("Cold", 0),
        },
        "top_coffees": top_coffees,
        "top_flavors": top_flavors,
        "top_combos": top_combos,
        "hourly_series": hourly_series,
        "daily_series": daily_series,
        "ai_mode": ai_mode,
        "ai_mode_label": (
            f"Google Gemini Analytics ({settings.GEMINI_MODEL})"
            if ai_mode == "gemini"
            else "Data-Driven AI Analytics Engine (Live SQLite Metrics)"
        ),
        "insights": insights,
    }
