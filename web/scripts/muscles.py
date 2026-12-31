"""Makes the avatar and muscle pictures in src/assets/muscles from the two Gemini avatar pictures.

python scripts/muscles.py avatar-front.webp avatar-back.webp   (1500 x 2000, magenta background)
Needs: pip install pillow numpy scipy
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.interpolate import splev, splprep

OUT = Path(__file__).parent.parent / 'src/assets/muscles'
CROP = (258, 108, 1242, 1912)  # the same for both sides, so the avatar does not jump when it turns
SIZE = (546, 1001)
LIME = np.array([198, 255, 61.])

# Outlines on the left half of each picture. The right half is the mirror image around x = 750.
FRONT = {
    'chest': [(741, 598), (690, 578), (630, 572), (588, 590), (566, 640), (570, 700), (596, 735), (640, 750), (695, 742), (733, 715), (742, 660)],
    'upper-chest': [(741, 594), (690, 576), (630, 570), (588, 586), (566, 632), (600, 652), (660, 650), (715, 662), (742, 664)],
    'lower-chest': [(742, 668), (715, 668), (660, 662), (600, 664), (568, 660), (572, 702), (596, 736), (640, 751), (695, 743), (733, 716)],
    'front-shoulders': [(572, 552), (535, 562), (512, 600), (508, 650), (526, 690), (552, 688), (557, 640), (580, 588)],
    'side-shoulders': [(540, 548), (505, 570), (482, 610), (474, 660), (478, 700), (502, 700), (500, 650), (505, 600), (528, 566)],
    'biceps': [(512, 704), (548, 700), (564, 730), (566, 775), (548, 820), (516, 850), (480, 838), (466, 808), (478, 760), (492, 722)],
    'forearms': [(448, 840), (424, 868), (406, 920), (392, 980), (376, 1034), (404, 1046), (436, 1040), (462, 1000), (496, 940), (518, 880), (500, 866), (472, 858)],
    'quadriceps': [(618, 1070), (590, 1130), (572, 1210), (564, 1300), (576, 1362), (612, 1386), (652, 1384), (692, 1362), (712, 1300), (722, 1220), (712, 1150), (672, 1090)],
}
BACK = {
    'triceps': [(498, 700), (540, 694), (562, 728), (564, 778), (542, 826), (512, 846), (478, 842), (462, 806), (474, 756), (484, 720)],
    'rear-shoulders': [(560, 552), (518, 566), (488, 604), (478, 655), (488, 692), (530, 690), (562, 672), (590, 628), (598, 580)],
    'side-shoulders': [(534, 550), (505, 570), (482, 610), (474, 660), (478, 698), (500, 696), (498, 650), (503, 600), (524, 568)],
    'upper-back': [(740, 500), (706, 512), (660, 534), (618, 562), (604, 610), (618, 664), (660, 712), (706, 748), (741, 790)],
    'lats': [(580, 690), (602, 700), (640, 732), (690, 770), (728, 812), (734, 860), (706, 900), (664, 918), (624, 900), (606, 850), (590, 790), (578, 735)],
    'glutes': [(738, 1060), (690, 1034), (634, 1040), (598, 1084), (590, 1140), (618, 1182), (672, 1196), (720, 1180), (740, 1140)],
    'hamstrings': [(582, 1200), (566, 1270), (562, 1340), (574, 1396), (620, 1412), (668, 1408), (694, 1370), (712, 1300), (720, 1226), (680, 1216), (630, 1212)],
}


def cut(path):
    """Removes the magenta and the pink edge it leaves."""
    a = np.asarray(Image.open(path).convert('RGB')).astype(float)
    bg = np.array([254., 1, 254])
    k = (np.minimum(a[..., 0], a[..., 2]) - a[..., 1]) / (bg[0] - bg[1])
    alpha = 1 - np.clip((k - .06) / .84, 0, 1)
    c = np.clip((a - (1 - alpha[..., None]) * bg) / np.maximum(alpha[..., None], .02), 0, 255)
    pink = np.maximum(np.minimum(c[..., 0], c[..., 2]) - c[..., 1] - 6, 0)
    c[..., 0] -= pink
    c[..., 2] -= pink
    alpha[alpha < .04] = 0
    return c, alpha


def save(rgb, alpha, name):
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype('uint8'), 'RGBA')
    im.crop(CROP).resize(SIZE, Image.LANCZOS).save(OUT / f'{name}.webp', quality=84, method=6)


def area(points):
    p = np.array(points + points[:1], float)
    x, y = splev(np.linspace(0, 1, 300), splprep(p.T, s=0, per=True)[0])
    im = Image.new('L', (1500, 2000))
    d = ImageDraw.Draw(im)
    d.polygon(list(zip(x, y)), fill=255)
    d.polygon(list(zip(1500 - x, y)), fill=255)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(5))) / 255


OUT.mkdir(exist_ok=True)
for side, path, muscles in (('front', sys.argv[1], FRONT), ('back', sys.argv[2], BACK)):
    rgb, alpha = cut(path)
    save(rgb, alpha, f'avatar-{side}')
    light = rgb @ [.299, .587, .114]
    for name, points in muscles.items():
        m = area(points) * alpha
        shade = np.clip(.92 * light / np.average(light, weights=m), .45, 1)[..., None]  # keeps the light and shadows of the body
        save(LIME * shade, m, f'{side}-{name}')
