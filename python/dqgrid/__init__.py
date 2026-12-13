"""
dqGrid Unified Python Package
-----------------------------
DataFrame-like fluent reporting grid for Marimo, Jupyter, Plotly Dash,
Flask/Django/FastAPI, Streamlit, Kivy, and Desktop (pywebview).

Example (Marimo / Jupyter):
    from dqgrid import dqGrid
    dqGrid(df).theme("fluent", "teal").group_by("region", subtotal=True).summary({"amount": "sum"})
"""

import html
import json
import os
import uuid
from typing import Any, Dict, List, Optional, Union


def _to_records(data: Any) -> List[Dict[str, Any]]:
    if data is None:
        return []
    if isinstance(data, list):
        return data
    # pandas DataFrame
    if hasattr(data, "to_dict"):
        try:
            return data.to_dict(orient="records")
        except TypeError:
            return data.to_dict("records")
    # polars DataFrame
    if hasattr(data, "to_dicts"):
        return data.to_dicts()
    return list(data)


def _read_asset(filename: str) -> str:
    pkg_asset = os.path.join(os.path.dirname(__file__), "assets", filename)
    if os.path.exists(pkg_asset):
        with open(pkg_asset, encoding="utf-8") as f:
            return f.read()
    repo_dist = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "dist", filename))
    if os.path.exists(repo_dist):
        with open(repo_dist, encoding="utf-8") as f:
            return f.read()
    return ""


def _json_for_script(value: Any) -> str:
    """Serialize a value for an inline script without allowing HTML breakout."""
    return (
        json.dumps(value, ensure_ascii=False, default=str)
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("&", "\\u0026")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


class dqGrid:
    def __init__(self, data: Any = None, **config: Any):
        self._data: List[Dict[str, Any]] = _to_records(data)
        self._config: Dict[str, Any] = {
            "theme": "fluent",
            "colorScheme": "fluent-blue",
            "height": 440,
            "searchMode": "none",
            "columnFilter": "popover",
            "headerMenu": True,
            "autoColumns": True,
        }
        self._config.update(config)
        self._col_overrides: Dict[str, Dict[str, Any]] = {}

    def theme(self, theme: str = "fluent", color_scheme: str = "fluent-blue", accent_color: str = "") -> "dqGrid":
        self._config["theme"] = theme
        self._config["colorScheme"] = color_scheme
        if accent_color:
            self._config["accentColor"] = accent_color
        return self

    def height(self, value: Union[int, str]) -> "dqGrid":
        self._config["height"] = value
        return self

    def group_by(self, fields: Union[str, List[str]], subtotal: bool = True, subtotal_mode: str = "group") -> "dqGrid":
        self._config["groupable"] = True
        self._config["groupBy"] = fields if isinstance(fields, list) else [fields]
        self._config["groupSubtotal"] = subtotal
        self._config["subtotalMode"] = subtotal_mode
        return self

    def total(self, enabled: bool = True) -> "dqGrid":
        self._config["footerSummary"] = enabled
        return self

    def summary(self, mapping: Dict[str, str]) -> "dqGrid":
        for col, agg in mapping.items():
            self._col_overrides.setdefault(col, {})["summary"] = agg
        self._config["footerSummary"] = True
        return self

    def format(self, mapping: Dict[str, Any]) -> "dqGrid":
        for col, fmt in mapping.items():
            ov = self._col_overrides.setdefault(col, {})
            if isinstance(fmt, str) and any(tok in fmt for tok in ("YYYY", "MM", "DD", "HH")):
                ov["dateFormat"] = fmt
            else:
                ov["format"] = fmt
        return self

    def pin(self, *cols: str) -> "dqGrid":
        for col in cols:
            self._col_overrides.setdefault(col, {})["pinned"] = "left"
        return self

    def pivot(self, rows: Optional[List[str]] = None, cols: Optional[List[str]] = None, values: Optional[List[Dict[str, str]]] = None, active: bool = False) -> "dqGrid":
        self._config["pivot"] = {
            "enabled": True,
            "active": active,
            "rows": rows or [],
            "cols": cols or [],
            "values": values or [],
        }
        return self

    def export(self, formats: Optional[List[str]] = None, file_name: str = "dqgrid-report", sheet_name: str = "Report") -> "dqGrid":
        fmts = formats or ["excel", "csv", "json"]
        self._config["export"] = {
            "enabled": True,
            "defaultFormat": fmts[0],
            "formats": fmts,
            "fileName": file_name,
            "sheetName": sheet_name,
        }
        return self

    def _build_opts(self) -> Dict[str, Any]:
        opts = dict(self._config)
        if self._col_overrides and "columns" not in opts and self._data:
            sample = self._data[0]
            cols = []
            for k, v in sample.items():
                c = {"title": str(k).replace("_", " ").title(), "dataIndx": k, "width": 140}
                if isinstance(v, (int, float)):
                    c["align"] = "right"
                c.update(self._col_overrides.get(k, {}))
                cols.append(c)
            opts["columns"] = cols
        elif self._col_overrides and "columns" in opts:
            for c in opts["columns"]:
                dx = c.get("dataIndx")
                if dx in self._col_overrides:
                    c.update(self._col_overrides[dx])
        opts["data"] = self._data
        return opts

    def to_html(self, grid_id: Optional[str] = None, inline: bool = True, asset_path: str = "/static/dqgrid", include_jquery: bool = True) -> str:
        raw_gid = grid_id or ("dqgrid_" + uuid.uuid4().hex[:8])
        gid = html.escape(raw_gid, quote=True)
        gid_json = _json_for_script(raw_gid)
        cfg_json = _json_for_script(self._build_opts())

        if inline:
            css = _read_asset("dqgrid.css")
            core_js = _read_asset("dqgrid-core.js")
            jq_code = _read_asset("jquery.min.js") if include_jquery else ""
            jq_json = _json_for_script(jq_code)
            core_json = _json_for_script(core_js)
            return (
                f'<style data-dqgrid-css="1">{css}</style>\n'
                f'<div id="{gid}"></div>\n'
                f"<script>\n"
                f"(function(w){{\n"
                f"  if (!w.jQuery) {{ var jq = {jq_json}; if (jq) (new Function(jq))(); }}\n"
                f"  if (w.jQuery && (!w.jQuery.fn || !w.jQuery.fn.dqGrid)) {{ var cr = {core_json}; if (cr) (new Function(cr))(); }}\n"
                f"  w.jQuery(function($){{ $(document.getElementById({gid_json})).dqGrid({cfg_json}); }});\n"
                f"}})(window);\n"
                f"</script>"
            )

        raw_ap = asset_path.rstrip("/")
        ap = html.escape(raw_ap, quote=True)
        ap_json = _json_for_script(raw_ap)
        return (
            f'<link rel="stylesheet" href="{ap}/dqgrid.css">\n'
            f'<div id="{gid}"></div>\n'
            f"<script>\n"
            f"(function(w){{\n"
            f"  function loadScript(src, cb){{ var s=document.createElement('script'); s.src=src; s.onload=cb; document.head.appendChild(s); }}\n"
            f"  function boot(){{ loadScript({ap_json} + '/dqgrid.js', function(){{ w.jQuery(function($){{ $(document.getElementById({gid_json})).dqGrid({cfg_json}); }}); }}); }}\n"
            f"  if (w.jQuery) boot();\n"
            f"  else loadScript('https://code.jquery.com/jquery-3.7.1.min.js', boot);\n"
            f"}})(window);\n"
            f"</script>"
        )

    def _repr_html_(self) -> str:
        """Auto-renders inline in Marimo, Jupyter, and IPython notebooks."""
        return self.to_html(inline=True)

    def view(self, grid_id: Optional[str] = None) -> str:
        return self.to_html(grid_id=grid_id, inline=True)

    def to_streamlit(self, height: int = 480):
        import streamlit.components.v1 as components  # type: ignore
        doc = f'<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:0;font-family:Segoe UI,sans-serif;">{self.to_html(inline=True)}</body></html>'
        components.html(doc, height=height, scrolling=False)

    def to_dash(self, grid_id: str, style: Optional[Dict[str, Any]] = None):
        from dash import html as dash_html, dcc  # type: ignore
        opts = self._build_opts()
        data = opts.pop("data", [])
        return dash_html.Div([dcc.Store(id=f"{grid_id}-store", data={"config": opts, "data": data}), dash_html.Div(id=grid_id, style=style or {})])

    def open_window(self, title: str = "dqGrid Desktop", width: int = 1180, height: int = 720):
        import webview  # type: ignore
        doc = f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{{margin:0;padding:0;width:100%;height:100%;overflow:hidden;}}</style></head><body>{self.to_html(inline=True)}</body></html>'
        webview.create_window(title, html=doc, width=width, height=height)
        webview.start()

    def to_kivy(self):
        from .kivy import dqGridKivy  # type: ignore
        opts = self._build_opts()
        return dqGridKivy(data=opts.get("data", []), columns=opts.get("columns"))
