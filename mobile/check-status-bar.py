"""Usage: check-status-bar.py <screenshot.bmp>. Fails unless the status bar is light text on a dark page."""
import struct
import sys

data = open(sys.argv[1], "rb").read()
start = struct.unpack_from("<I", data, 10)[0]
width, height, _, bits = struct.unpack_from("<iiHH", data, 18)
size, row = bits // 8, (width * bits + 31) // 32 * 4
shades = []
for y in range(abs(height) // 20):  # the top 5% of the screen
    line = start + (y if height < 0 else height - 1 - y) * row
    shades += [sum(data[line + x * size : line + x * size + 3]) // 3 for x in range(width)]
shades.sort()
middle = shades[len(shades) // 2]
light = sum(s > 200 for s in shades)
print(f"Status bar: background {middle}, {light} light pixels of {len(shades)}.")
sys.exit(0 if middle < 40 and light > 200 else "The status bar isn't light text on a dark page.")
