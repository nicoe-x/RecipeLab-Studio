package main

import (
	"image"
	"image/color"
	"math"
	"os"

	"github.com/tc-hib/winres"
	"github.com/tc-hib/winres/version"
)

func drawIcon(size int) image.Image {
	img := image.NewRGBA(image.Rect(0, 0, size, size))
	f := float64(size)
	cx, cy := f*0.5, f*0.52

	for y := 0; y < size; y++ {
		for x := 0; x < size; x++ {
			px, py := float64(x)+0.5, float64(y)+0.5
			// Rounded darkroom squircle background
			pad := f * 0.05
			rad := f * 0.22
			inBg := false
			var bgAlpha float64
			if px >= pad && px <= f-pad && py >= pad && py <= f-pad {
				dx := math.Max(0, math.Max(pad+rad-px, px-(f-pad-rad)))
				dy := math.Max(0, math.Max(pad+rad-py, py-(f-pad-rad)))
				distCorner := math.Hypot(dx, dy)
				if distCorner <= rad+0.8 {
					inBg = true
					bgAlpha = math.Max(0, math.Min(1, rad+0.8-distCorner))
				}
			}
			if !inBg {
				continue
			}

			// Subtle dark gradient (#171b24 -> #0d1016)
			t := py / f
			r := 26*(1-t) + 12*t
			g := 30*(1-t) + 15*t
			b := 40*(1-t) + 21*t

			// Top-right warm Sony alpha orange/gold Tally dot
			dotD := math.Hypot(px-f*0.79, py-f*0.22)
			if dotD < f*0.055 {
				a := math.Max(0, math.Min(1, f*0.055-dotD+0.5))
				r = r*(1-a) + 240*a
				g = g*(1-a) + 132*a
				b = b*(1-a) + 65*a
			}

			// Camera lens rings around (cx, cy)
			d := math.Hypot(px-cx, py-cy)
			// Golden outer mount ring (Sony E-mount cinnabar/amber gold)
			if math.Abs(d-f*0.31) < f*0.032 {
				a := math.Max(0, math.Min(1, (f*0.032-math.Abs(d-f*0.31))/(f*0.012)))
				r = r*(1-a) + 240*a
				g = g*(1-a) + 182*a
				b = b*(1-a) + 87*a
			} else if d < f*0.28 {
				// Deep optical glass interior
				r, g, b = 13, 18, 26
				// Teal multi-coating inner ring
				if math.Abs(d-f*0.20) < f*0.022 {
					a := math.Max(0, math.Min(1, (f*0.022-math.Abs(d-f*0.20))/(f*0.01)))
					r = r*(1-a) + 111*a
					g = g*(1-a) + 209*a
					b = b*(1-a) + 178*a
				}
				// Lens reflection highlight arc (top-left)
				refD := math.Hypot(px-(cx-f*0.08), py-(cy-f*0.08))
				if refD < f*0.07 {
					a := (1 - refD/(f*0.07)) * 0.65
					r = r*(1-a) + 255*a
					g = g*(1-a) + 245*a
					b = b*(1-a) + 225*a
				}
				// Subtle cyan coating glint (bottom-right)
				ref2 := math.Hypot(px-(cx+f*0.08), py-(cy+f*0.08))
				if ref2 < f*0.055 {
					a := (1 - ref2/(f*0.055)) * 0.45
					r = r*(1-a) + 111*a
					g = g*(1-a) + 215*a
					b = b*(1-a) + 190*a
				}
			}

			img.SetRGBA(x, y, color.RGBA{
				R: uint8(math.Max(0, math.Min(255, r*bgAlpha))),
				G: uint8(math.Max(0, math.Min(255, g*bgAlpha))),
				B: uint8(math.Max(0, math.Min(255, b*bgAlpha))),
				A: uint8(math.Max(0, math.Min(255, 255*bgAlpha))),
			})
		}
	}
	return img
}

func main() {
	rs := winres.ResourceSet{}
	ico, err := winres.NewIconFromImages([]image.Image{
		drawIcon(256),
		drawIcon(64),
		drawIcon(48),
		drawIcon(32),
		drawIcon(16),
	})
	if err != nil {
		panic(err)
	}
	// Set both ID 1 (used by go-webview2 WindowOptions.IconId) and APPICON
	if err := rs.SetIcon(winres.ID(1), ico); err != nil {
		panic(err)
	}

	rs.SetManifest(winres.AppManifest{
		Description:    "Recipe Lab Studio Desktop",
		Compatibility:  winres.Win10AndAbove,
		UseCommonControlsV6: true,
		DPIAwareness:   winres.DPIPerMonitorV2,
	})

	vi := version.Info{
		FileVersion:    [4]uint16{2, 0, 0, 0},
		ProductVersion: [4]uint16{2, 0, 0, 0},
	}
	vi.Set(version.LangDefault, version.ProductName, "Recipe Lab Studio")
	vi.Set(version.LangDefault, version.FileDescription, "Recipe Lab Studio - 索尼相机胶片暗房与无线伴侣")
	vi.Set(version.LangDefault, version.CompanyName, "Recipe Lab Studio")
	vi.Set(version.LangDefault, version.OriginalFilename, "RecipeLab-Studio.exe")
	rs.SetVersionInfo(vi)

	f, err := os.Create("rsrc_windows_amd64.syso")
	if err != nil {
		panic(err)
	}
	defer f.Close()
	if err := rs.WriteObject(f, winres.ArchAMD64); err != nil {
		panic(err)
	}
}
