"""Raise a number to have the pictures it touches drawn again; everything else is skipped."""
PIPELINE = 1        # light, camera, paint filter, export
TEMPLATES = {}      # template name -> version (needed only when the engine step behind it changes; a changed spec is noticed by itself)
PIECES = {}         # piece name -> version
VESSELS = {}
