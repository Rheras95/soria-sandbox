"""Conversión de grados (WGS84/ETRS89) a metros UTM 30N (EPSG:25830), serie de Krüger. Error muy inferior al centímetro."""
import math

A, F, K0, FE, LON0 = 6378137.0, 1 / 298.257222101, 0.9996, 500000.0, math.radians(-3)
_n = F / (2 - F)
_R = A / (1 + _n) * (1 + _n**2 / 4 + _n**4 / 64)
_a = (_n / 2 - 2 * _n**2 / 3 + 5 * _n**3 / 16, 13 * _n**2 / 48 - 3 * _n**3 / 5, 61 * _n**3 / 240)
_c = 2 * math.sqrt(_n) / (1 + _n)


def utm(lat, lon):
    f, l = math.radians(lat), math.radians(lon) - LON0
    t = math.sinh(math.atanh(math.sin(f)) - _c * math.atanh(_c * math.sin(f)))
    x, y = math.atan2(t, math.cos(l)), math.atanh(math.sin(l) / math.sqrt(1 + t * t))
    e = y + sum(a * math.cos(2 * j * x) * math.sinh(2 * j * y) for j, a in enumerate(_a, 1))
    n = x + sum(a * math.sin(2 * j * x) * math.cosh(2 * j * y) for j, a in enumerate(_a, 1))
    return FE + K0 * _R * e, K0 * _R * n
