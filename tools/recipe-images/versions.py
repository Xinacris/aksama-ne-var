"""Raise a number to have the pictures it touches drawn again; everything else is skipped."""
PIPELINE = 1        # light, camera, paint filter, export
TEMPLATES = {}      # template name -> version (needed only when the engine step behind it changes; a changed spec is noticed by itself)
PIECES = {'fish_fl': 2, 'potato_c': 1, **dict.fromkeys(('thigh', 'thigh_red', 'thigh_pale', 'thigh_dark', 'thigh_xs', 'thigh_tan', 'wing', 'wing_red', 'chop', 'poached', 'bacon', 'redpepper_r', 'artichoke_veg'), 2), 'wing': 3, 'wing_red': 3, **dict.fromkeys(('taco_fish', 'wedge_apple', 'wedge_quiche', 'burger_pull', 'bean_brown', 'bean_eye', 'kemalpasa'), 2)}   # piece name -> version
VESSELS = {}
