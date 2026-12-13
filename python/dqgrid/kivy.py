"""
dqGrid Native Kivy Data Grid (RecycleView Virtual Scroll)
--------------------------------------------------------
Lightweight plug-and-play data grid widget for Kivy desktop/mobile apps:
- Virtual scrolling via Kivy RecycleView (handles large datasets smoothly)
- Auto-populate columns from list[dict] JSON or custom column definitions
- Clickable header sorting (Asc / Desc)
- Live search filter bar + odd/even FluentBlueLight row shading
- Built-in export_csv() and export_json()

Usage:
    from dqgrid_kivy import dqGridKivy
    grid = dqGridKivy(data=rows, columns=[...])
"""

import csv
import json
from typing import Any, Dict, List, Optional

from kivy.graphics import Color, Rectangle  # type: ignore
from kivy.metrics import dp  # type: ignore
from kivy.properties import ListProperty, StringProperty  # type: ignore
from kivy.uix.boxlayout import BoxLayout  # type: ignore
from kivy.uix.button import Button  # type: ignore
from kivy.uix.label import Label  # type: ignore
from kivy.uix.recycleboxlayout import RecycleBoxLayout  # type: ignore
from kivy.uix.recycleview import RecycleView  # type: ignore
from kivy.uix.recycleview.views import RecycleDataViewBehavior  # type: ignore
from kivy.uix.textinput import TextInput  # type: ignore


class _dqKivyRow(RecycleDataViewBehavior, BoxLayout):
    index = 0
    row_cells = ListProperty([])

    def __init__(self, **kwargs):
        super().__init__(orientation="horizontal", size_hint_y=None, height=dp(32), **kwargs)
        with self.canvas.before:
            self._bg_color = Color(1, 1, 1, 1)
            self._bg_rect = Rectangle(pos=self.pos, size=self.size)
        self.bind(pos=self._sync_bg, size=self._sync_bg)

    def _sync_bg(self, *_):
        self._bg_rect.pos = self.pos
        self._bg_rect.size = self.size

    def refresh_view_attrs(self, rv, index, data):
        self.index = index
        is_even = (index % 2) == 1
        self._bg_color.rgba = (0.97, 0.98, 0.99, 1) if is_even else (1, 1, 1, 1)
        self.clear_widgets()
        for cell in data.get("cells", []):
            lbl = Label(
                text=str(cell.get("text", "")),
                color=(0.14, 0.14, 0.14, 1),
                halign=cell.get("align", "left"),
                valign="middle",
                padding=(dp(8), 0),
                shorten=True,
                shorten_from="right",
                size_hint_x=cell.get("weight", 1),
            )
            lbl.bind(size=lambda inst, val: setattr(inst, "text_size", val))
            self.add_widget(lbl)
        return super().refresh_view_attrs(rv, index, data)


class dqGridKivy(BoxLayout):
    search_text = StringProperty("")

    def __init__(
        self,
        data: Optional[List[Dict[str, Any]]] = None,
        columns: Optional[List[Dict[str, Any]]] = None,
        accent_rgba=(0.06, 0.42, 0.74, 1),
        **kwargs,
    ):
        super().__init__(orientation="vertical", **kwargs)
        self.raw_data: List[Dict[str, Any]] = list(data or [])
        self.columns: List[Dict[str, Any]] = list(columns or [])
        if not self.columns and self.raw_data:
            self.columns = self._auto_columns(self.raw_data)

        self.accent_rgba = accent_rgba
        self.sort_by: Optional[str] = None
        self.sort_dir: str = "asc"
        self.filtered_data: List[Dict[str, Any]] = list(self.raw_data)

        # Toolbar
        toolbar = BoxLayout(size_hint_y=None, height=dp(38), padding=(dp(6), dp(4)), spacing=dp(6))
        self._search_input = TextInput(
            hint_text="Filter rows...",
            multiline=False,
            size_hint_x=0.6,
            font_size=dp(13),
        )
        self._search_input.bind(text=self._on_search)
        btn_csv = Button(text="CSV", size_hint_x=0.2, background_color=accent_rgba, color=(1, 1, 1, 1))
        btn_csv.bind(on_release=lambda *_: self.export_csv("dqgrid-kivy.csv"))
        btn_json = Button(text="JSON", size_hint_x=0.2, background_color=accent_rgba, color=(1, 1, 1, 1))
        btn_json.bind(on_release=lambda *_: self.export_json("dqgrid-kivy.json"))
        toolbar.add_widget(self._search_input)
        toolbar.add_widget(btn_csv)
        toolbar.add_widget(btn_json)
        self.add_widget(toolbar)

        # Header
        self._header = BoxLayout(size_hint_y=None, height=dp(34))
        self.add_widget(self._header)

        # RecycleView Body
        self._rv = RecycleView()
        layout = RecycleBoxLayout(
            default_size=(None, dp(32)),
            default_size_hint=(1, None),
            size_hint_y=None,
            orientation="vertical",
        )
        layout.bind(minimum_height=layout.setter("height"))
        self._rv.add_widget(layout)
        self._rv.viewclass = _dqKivyRow
        self.add_widget(self._rv)

        # Footer
        self._footer = Label(
            text="Total: 0 rows",
            size_hint_y=None,
            height=dp(26),
            color=(0.38, 0.38, 0.38, 1),
            halign="left",
            padding=(dp(8), 0),
        )
        self._footer.bind(size=lambda inst, val: setattr(inst, "text_size", val))
        self.add_widget(self._footer)

        self._render_header()
        self._refresh_rows()

    def _auto_columns(self, rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        sample = rows[0] if rows else {}
        cols = []
        for k, v in sample.items():
            cols.append({
                "title": str(k).replace("_", " ").title(),
                "dataIndx": k,
                "align": "right" if isinstance(v, (int, float)) else "left",
                "weight": 0.6 if k.lower() == "id" else 1.0,
            })
        return cols

    def set_data(self, rows: List[Dict[str, Any]]):
        self.raw_data = list(rows or [])
        if not self.columns and self.raw_data:
            self.columns = self._auto_columns(self.raw_data)
            self._render_header()
        self._refresh_rows()

    def _on_search(self, _inst, value: str):
        self.search_text = value.strip().lower()
        self._refresh_rows()

    def _on_sort(self, col_key: str):
        if self.sort_by == col_key:
            self.sort_dir = "desc" if self.sort_dir == "asc" else "asc"
        else:
            self.sort_by = col_key
            self.sort_dir = "asc"
        self._render_header()
        self._refresh_rows()

    def _render_header(self):
        self._header.clear_widgets()
        for c in self.columns:
            key = c["dataIndx"]
            ind = (" ^" if self.sort_dir == "asc" else " v") if self.sort_by == key else ""
            btn = Button(
                text=str(c.get("title", key)) + ind,
                bold=True,
                background_normal="",
                background_color=(0.95, 0.96, 0.98, 1),
                color=(0.14, 0.16, 0.2, 1),
                size_hint_x=c.get("weight", 1.0),
            )
            btn.bind(on_release=lambda _b, k=key: self._on_sort(k))
            self._header.add_widget(btn)

    def _refresh_rows(self):
        q = self.search_text
        if not q:
            rows = list(self.raw_data)
        else:
            keys = [c["dataIndx"] for c in self.columns]
            rows = [r for r in self.raw_data if any(q in str(r.get(k, "")).lower() for k in keys)]

        if self.sort_by:
            sk = self.sort_by
            rev = self.sort_dir == "desc"
            rows.sort(key=lambda r: (r.get(sk) is None, str(r.get(sk, ""))), reverse=rev)

        self.filtered_data = rows
        rv_data = []
        for r in rows:
            rv_data.append({
                "cells": [
                    {
                        "text": "" if r.get(c["dataIndx"]) is None else r.get(c["dataIndx"]),
                        "align": c.get("align", "left"),
                        "weight": c.get("weight", 1.0),
                    }
                    for c in self.columns
                ]
            })
        self._rv.data = rv_data
        self._footer.text = f"Total: {len(rows):,} rows | dqGrid Kivy"

    def export_csv(self, file_path: str = "dqgrid-kivy.csv"):
        keys = [c["dataIndx"] for c in self.columns]
        with open(file_path, "w", newline="", encoding="utf-8-sig") as f:
            writer = csv.DictWriter(f, fieldnames=keys, extrasaction="ignore")
            writer.writeheader()
            writer.writerows(self.filtered_data)
        return file_path

    def export_json(self, file_path: str = "dqgrid-kivy.json"):
        with open(file_path, "w", encoding="utf-8") as f:
            json.dump(self.filtered_data, f, ensure_ascii=False, indent=2, default=str)
        return file_path
