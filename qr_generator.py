"""Pure-Python ISO/IEC 18004 QR Code SVG generator (Byte mode, ECC Level M, Versions 1-8).

Generates authentic, scannable QR codes with zero third-party dependencies.
"""

from __future__ import annotations

import html

# GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
_GF_EXP = [0] * 512
_GF_LOG = [0] * 256
_val = 1
for _i in range(255):
    _GF_EXP[_i] = _val
    _GF_LOG[_val] = _i
    _val <<= 1
    if _val & 0x100:
        _val ^= 0x11D
for _i in range(255, 512):
    _GF_EXP[_i] = _GF_EXP[_i - 255]


def _gf_mul(a: int, b: int) -> int:
    if a == 0 or b == 0:
        return 0
    return _GF_EXP[_GF_LOG[a] + _GF_LOG[b]]


def _rs_generator_poly(degree: int) -> list[int]:
    poly = [1]
    for i in range(degree):
        root = _GF_EXP[i]
        next_poly = [0] * (len(poly) + 1)
        for j, coef in enumerate(poly):
            next_poly[j] ^= coef
            next_poly[j + 1] ^= _gf_mul(coef, root)
        poly = next_poly
    return poly


def _rs_encode(data: list[int], ec_count: int) -> list[int]:
    gen = _rs_generator_poly(ec_count)
    res = list(data) + [0] * ec_count
    for i in range(len(data)):
        coef = res[i]
        if coef != 0:
            for j in range(1, len(gen)):
                res[i + j] ^= _gf_mul(gen[j], coef)
    return res[len(data):]


# Error Correction Level M parameters for Versions 1..8
# (version): (total_codewords, ec_per_block, group1_blocks, group1_data_cw, group2_blocks, group2_data_cw, alignment_centers)
_VERSION_SPECS: dict[int, tuple[int, int, int, int, int, int, list[int]]] = {
    1: (26, 10, 1, 16, 0, 0, []),
    2: (44, 16, 1, 28, 0, 0, [6, 18]),
    3: (70, 26, 1, 44, 0, 0, [6, 22]),
    4: (100, 18, 2, 32, 0, 0, [6, 26]),
    5: (134, 24, 2, 43, 0, 0, [6, 30]),
    6: (172, 16, 4, 27, 0, 0, [6, 34]),
    7: (196, 18, 4, 31, 0, 0, [6, 22, 38]),
    8: (242, 22, 2, 38, 2, 39, [6, 24, 42]),
}


def _select_version(byte_len: int) -> int:
    for version, (_, _, g1_b, g1_d, g2_b, g2_d, _) in _VERSION_SPECS.items():
        data_cw = g1_b * g1_d + g2_b * g2_d
        # 4-bit mode + 8-bit char count (versions 1..9) = 12 bits overhead
        capacity_bytes = (data_cw * 8 - 12) // 8
        if byte_len <= capacity_bytes:
            return version
    raise ValueError("Payload too long for QR versions 1-8")


def _encode_data_codewords(payload: bytes, version: int) -> list[int]:
    _, _, g1_b, g1_d, g2_b, g2_d, _ = _VERSION_SPECS[version]
    total_data_cw = g1_b * g1_d + g2_b * g2_d

    bits: list[int] = []

    def push_bits(val: int, width: int) -> None:
        for shift in range(width - 1, -1, -1):
            bits.append((val >> shift) & 1)

    push_bits(0b0100, 4)  # Byte mode
    push_bits(len(payload), 8)
    for byte in payload:
        push_bits(byte, 8)

    max_bits = total_data_cw * 8
    terminator = min(4, max_bits - len(bits))
    push_bits(0, terminator)
    while len(bits) % 8 != 0:
        bits.append(0)

    codewords = [
        int("".join(str(b) for b in bits[i : i + 8]), 2)
        for i in range(0, len(bits), 8)
    ]
    pad_bytes = [0xEC, 0x11]
    idx = 0
    while len(codewords) < total_data_cw:
        codewords.append(pad_bytes[idx % 2])
        idx += 1
    return codewords


def _interleave_blocks(data_cw: list[int], version: int) -> list[int]:
    _, ec_per_block, g1_b, g1_d, g2_b, g2_d, _ = _VERSION_SPECS[version]
    blocks: list[list[int]] = []
    ec_blocks: list[list[int]] = []
    offset = 0

    for _ in range(g1_b):
        blk = data_cw[offset : offset + g1_d]
        offset += g1_d
        blocks.append(blk)
        ec_blocks.append(_rs_encode(blk, ec_per_block))

    for _ in range(g2_b):
        blk = data_cw[offset : offset + g2_d]
        offset += g2_d
        blocks.append(blk)
        ec_blocks.append(_rs_encode(blk, ec_per_block))

    out: list[int] = []
    max_data_len = max(len(b) for b in blocks)
    for i in range(max_data_len):
        for blk in blocks:
            if i < len(blk):
                out.append(blk[i])
    for i in range(ec_per_block):
        for ec in ec_blocks:
            out.append(ec[i])
    return out


def _draw_finder(matrix: list[list[int | None]], reserved: list[list[bool]], r0: int, c0: int) -> None:
    size = len(matrix)
    for dr in range(-1, 8):
        for dc in range(-1, 8):
            r, c = r0 + dr, c0 + dc
            if 0 <= r < size and 0 <= c < size:
                reserved[r][c] = True
                if dr in (-1, 7) or dc in (-1, 7):
                    matrix[r][c] = 0
                elif dr in (0, 6) or dc in (0, 6) or (2 <= dr <= 4 and 2 <= dc <= 4):
                    matrix[r][c] = 1
                else:
                    matrix[r][c] = 0


def _draw_alignment(matrix: list[list[int | None]], reserved: list[list[bool]], cr: int, cc: int) -> None:
    for dr in range(-2, 3):
        for dc in range(-2, 3):
            r, c = cr + dr, cc + dc
            reserved[r][c] = True
            if abs(dr) == 2 or abs(dc) == 2 or (dr == 0 and dc == 0):
                matrix[r][c] = 1
            else:
                matrix[r][c] = 0


def _format_bits(mask_id: int) -> int:
    # ECC Level M = 00
    data = (0b00 << 3) | mask_id
    rem = data << 10
    poly = 0b10100110111
    for bit in range(14, 9, -1):
        if (rem >> bit) & 1:
            rem ^= poly << (bit - 10)
    return ((data << 10) | rem) ^ 0b101010000010010


def _apply_format_info(matrix: list[list[int]], mask_id: int) -> None:
    size = len(matrix)
    bits = _format_bits(mask_id)
    for i in range(6):
        matrix[8][i] = (bits >> (14 - i)) & 1
    matrix[8][7] = (bits >> 8) & 1
    matrix[8][8] = (bits >> 7) & 1
    matrix[7][8] = (bits >> 6) & 1
    for i in range(9, 15):
        matrix[14 - i][8] = (bits >> (14 - i)) & 1

    for i in range(7):
        matrix[size - 1 - i][8] = (bits >> (14 - i)) & 1
    for i in range(7, 15):
        matrix[8][size - 15 + i] = (bits >> (14 - i)) & 1


def _version_bits(version: int) -> int:
    rem = version << 12
    poly = 0b1111100100101
    for bit in range(17, 11, -1):
        if (rem >> bit) & 1:
            rem ^= poly << (bit - 12)
    return (version << 12) | rem


def _penalty_score(matrix: list[list[int]]) -> int:
    size = len(matrix)
    score = 0
    # Rule 1: 5+ adjacent same-color modules
    for r in range(size):
        run = 1
        for c in range(1, size):
            if matrix[r][c] == matrix[r][c - 1]:
                run += 1
            else:
                if run >= 5:
                    score += 3 + (run - 5)
                run = 1
        if run >= 5:
            score += 3 + (run - 5)
    for c in range(size):
        run = 1
        for r in range(1, size):
            if matrix[r][c] == matrix[r - 1][c]:
                run += 1
            else:
                if run >= 5:
                    score += 3 + (run - 5)
                run = 1
        if run >= 5:
            score += 3 + (run - 5)
    # Rule 2: 2x2 blocks
    for r in range(size - 1):
        for c in range(size - 1):
            v = matrix[r][c]
            if v == matrix[r][c + 1] == matrix[r + 1][c] == matrix[r + 1][c + 1]:
                score += 3
    # Rule 3: Finder-like 1:1:3:1:1 patterns
    p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0]
    p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1]
    for r in range(size):
        for c in range(size - 10):
            seg = matrix[r][c : c + 11]
            if seg == p1 or seg == p2:
                score += 40
    for c in range(size):
        for r in range(size - 10):
            seg = [matrix[r + k][c] for k in range(11)]
            if seg == p1 or seg == p2:
                score += 40
    # Rule 4: Dark ratio
    dark = sum(sum(row) for row in matrix)
    percent = (dark * 100) // (size * size)
    score += (abs(percent - 50) // 5) * 10
    return score


def generate_qr_matrix(text: str) -> list[list[int]]:
    """Build a 2D QR code matrix (1=dark, 0=light) for the provided string."""
    payload = text.encode("utf-8")
    version = _select_version(len(payload))
    size = version * 4 + 17
    data_cw = _encode_data_codewords(payload, version)
    stream = _interleave_blocks(data_cw, version)

    matrix: list[list[int | None]] = [[None] * size for _ in range(size)]
    reserved = [[False] * size for _ in range(size)]

    _draw_finder(matrix, reserved, 0, 0)
    _draw_finder(matrix, reserved, 0, size - 7)
    _draw_finder(matrix, reserved, size - 7, 0)

    # Timing patterns
    for i in range(8, size - 8):
        bit = 1 if i % 2 == 0 else 0
        if not reserved[6][i]:
            matrix[6][i] = bit
            reserved[6][i] = True
        if not reserved[i][6]:
            matrix[i][6] = bit
            reserved[i][6] = True

    # Dark module
    matrix[4 * version + 9][8] = 1
    reserved[4 * version + 9][8] = True

    # Alignment patterns
    centers = _VERSION_SPECS[version][6]
    for r in centers:
        for c in centers:
            if (r == 6 and c == 6) or (r == 6 and c == size - 7) or (r == size - 7 and c == 6):
                continue
            _draw_alignment(matrix, reserved, r, c)

    # Reserve format info regions
    for i in range(9):
        reserved[8][i] = True
        reserved[i][8] = True
    for i in range(8):
        reserved[8][size - 1 - i] = True
        reserved[size - 1 - i][8] = True

    # Version info for v >= 7
    if version >= 7:
        vbits = _version_bits(version)
        for i in range(18):
            bit = (vbits >> i) & 1
            r = i // 3
            c = size - 11 + (i % 3)
            matrix[r][c] = bit
            reserved[r][c] = True
            matrix[c][r] = bit
            reserved[c][r] = True

    # Place data bits in zig-zag order
    bit_stream = []
    for cw in stream:
        for shift in range(7, -1, -1):
            bit_stream.append((cw >> shift) & 1)

    bit_idx = 0
    col = size - 1
    upward = True
    while col > 0:
        if col == 6:
            col -= 1
        row_range = range(size - 1, -1, -1) if upward else range(size)
        for row in row_range:
            for dc in (0, -1):
                c = col + dc
                if not reserved[row][c]:
                    val = bit_stream[bit_idx] if bit_idx < len(bit_stream) else 0
                    matrix[row][c] = val
                    bit_idx += 1
        upward = not upward
        col -= 2

    mask_fns = [
        lambda r, c: (r + c) % 2 == 0,
        lambda r, c: r % 2 == 0,
        lambda r, c: c % 3 == 0,
        lambda r, c: (r + c) % 3 == 0,
        lambda r, c: ((r // 2) + (c // 3)) % 2 == 0,
        lambda r, c: ((r * c) % 2) + ((r * c) % 3) == 0,
        lambda r, c: (((r * c) % 2) + ((r * c) % 3)) % 2 == 0,
        lambda r, c: (((r + c) % 2) + ((r * c) % 3)) % 2 == 0,
    ]

    best_matrix: list[list[int]] | None = None
    best_score = 10**9
    for mask_id, fn in enumerate(mask_fns):
        cand = [
            [
                ((matrix[r][c] or 0) ^ (1 if (not reserved[r][c] and fn(r, c)) else 0))
                for c in range(size)
            ]
            for r in range(size)
        ]
        _apply_format_info(cand, mask_id)
        score = _penalty_score(cand)
        if score < best_score:
            best_score = score
            best_matrix = cand

    assert best_matrix is not None
    return best_matrix


def render_qr_svg(
    url: str,
    label: str = "",
    dark_color: str = "#241710",
    light_color: str = "#F5EBDD",
    module_size: int = 8,
) -> str:
    """Render a crisp vintage-themed SVG QR code card for a table URL."""
    matrix = generate_qr_matrix(url)
    n = len(matrix)
    quiet = 4
    qr_dim = (n + quiet * 2) * module_size
    footer_h = 44 if label else 0
    total_h = qr_dim + footer_h

    rects: list[str] = []
    for r in range(n):
        for c in range(n):
            if matrix[r][c] == 1:
                x = (c + quiet) * module_size
                y = (r + quiet) * module_size
                rects.append(f'<rect x="{x}" y="{y}" width="{module_size}" height="{module_size}" rx="1"/>')

    label_svg = ""
    if label:
        safe_label = html.escape(label)
        label_svg = (
            f'<text x="{qr_dim / 2}" y="{qr_dim + 24}" text-anchor="middle" '
            f'font-family="Georgia, serif" font-size="18" font-weight="700" fill="{dark_color}">'
            f'{safe_label}</text>'
        )

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {qr_dim} {total_h}" '
        f'width="{qr_dim}" height="{total_h}" role="img" aria-label="{html.escape(label or url)}">\n'
        f'  <rect width="{qr_dim}" height="{total_h}" rx="14" fill="{light_color}"/>\n'
        f'  <g fill="{dark_color}">{"".join(rects)}</g>\n'
        f'  {label_svg}\n'
        f'</svg>'
    )
