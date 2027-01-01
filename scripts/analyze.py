"""Analisis cepat CSV keuangan hasil sync dari DailyInThisEconomy.

Contoh pemakaian:
    python scripts/analyze.py path/ke/data/keuangan.csv
"""

from __future__ import annotations

import sys
from pathlib import Path
import pandas as pd


def rupiah(val: float | int) -> str:
    return f"Rp {int(round(val)):,}".replace(",", ".")


def main() -> None:
    if len(sys.argv) < 2:
        print("Penggunaan: python scripts/analyze.py <path-ke-keuangan.csv>")
        sys.exit(1)

    csv_path = Path(sys.argv[1])
    if not csv_path.exists():
        print(f"File tidak ditemukan: {csv_path}")
        sys.exit(1)

    df = pd.read_csv(csv_path)
    if df.empty:
        print("CSV kosong — belum ada transaksi untuk dianalisis.")
        return

    df["amount"] = pd.to_numeric(df["amount"], errors="coerce").fillna(0).astype(int)

    print("=== RINGKASAN TIPE TRANSAKSI ===")
    by_type = df.groupby("tx_type")["amount"].agg(["count", "sum"]).sort_values("sum", ascending=False)
    for tx_type, row in by_type.iterrows():
        print(f"- {tx_type:<10} : {int(row['count']):>3} transaksi | {rupiah(row['sum'])}")

    real_out = df[df["tx_type"] == "KELUAR"].copy()
    if real_out.empty:
        print("\nBelum ada transaksi KELUAR (pengeluaran riil).")
        return

    print("\n=== PENGELUARAN RIIL PER KATEGORI ===")
    total_out = real_out["amount"].sum()
    by_cat = real_out.groupby("category")["amount"].agg(["count", "sum"]).sort_values("sum", ascending=False)
    for cat, row in by_cat.iterrows():
        pct = (row["sum"] / total_out * 100) if total_out > 0 else 0
        print(f"- {cat:<20} : {int(row['count']):>3}x | {rupiah(row['sum'])} ({pct:.1f}%)")

    # Deteksi "bocor halus": transaksi <= Rp 25.000 yang sering berulang
    small = real_out[real_out["amount"] <= 25000]
    if not small.empty:
        print("\n=== INDIKASI BOCOR HALUS (<= Rp 25.000) ===")
        print(f"Total: {len(small)}x transaksi | {rupiah(small['amount'].sum())}")
        top_notes = (
            small.assign(label=small["note"].fillna(small["category"]).astype(str).str.strip())
            .groupby("label")["amount"]
            .agg(["count", "sum"])
            .sort_values("count", ascending=False)
            .head(5)
        )
        for label, row in top_notes.iterrows():
            print(f"- {label:<24} : {int(row['count'])}x | {rupiah(row['sum'])}")


if __name__ == "__main__":
    main()
