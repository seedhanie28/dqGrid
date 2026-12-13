<p align="left">
  <img src="https://raw.githubusercontent.com/seedhanie28/dqGrid/main/assets/dqgrid-logo.jpg" alt="dqGrid" width="220">
</p>

**dqGrid for Python** — DataFrame-like fluent reporting grid for **Marimo**, **Jupyter**, **Plotly Dash**, **Flask/Django/FastAPI**, **Streamlit**, **Kivy**, and **Desktop (`pywebview`)**.

- Zero manual JS/CSS copying — `dqgrid.css`, `dqgrid.js`, and `dqgrid-core.js` are bundled inside the package.
- Supports virtual scrolling (1M–2M+ rows), Excel-style Pivot Tables, Row Grouping & Subtotals, Count Distinct, Date/Numeric/IN/Between Popover Filters, 10 Color Schemes, and Styled `.xlsx` Export.

## Installation

```bash
pip install dqgrid
```

## Quick Start (Marimo / Jupyter)

```python
from dqgrid import dqGrid

dqGrid(df) \
  .theme("fluent", "teal") \
  .group_by("region", subtotal=True) \
  .summary({"amount": "sum", "region": "distinct"}) \
  .format({"amount": {"type": "currency", "locale": "id-ID"}, "tx_date": "DD MMM YYYY"}) \
  .export(["excel", "csv", "json"], "sales-report")
```

## Other Platforms

- **Flask / Django / FastAPI**: `dqGrid(df).theme("fluent", "teal").to_html()`
- **Plotly Dash**: `dqGrid(df).to_dash("my-grid")`
- **Streamlit**: `dqGrid(df).to_streamlit()`
- **Desktop (`pywebview`)**: `dqGrid(df).open_window()`
- **Kivy**: `dqGrid(df).to_kivy()`
