--!strict
-- Slop Factory house UI style for every District 1 game.
-- Rules and pictures: .claude/skills/roblox-ui-style/SKILL.md
--
-- Client-side only: this module only builds and animates UI. The server still owns
-- currency, purchases and rewards. Put it in ReplicatedStorage (Rojo) and require it
-- from LocalScripts.

local TweenService = game:GetService("TweenService")

local UIStyle = {}

-- COLOURS ---------------------------------------------------------------------------

UIStyle.Outline = Color3.fromHex("#1B1633") -- every outline, shadow and text stroke
UIStyle.White = Color3.fromHex("#FFFFFF")

-- Each swatch is a vertical gradient: Top -> Bottom.
UIStyle.Swatches = {
	green = { Top = Color3.fromHex("#9BF25F"), Bottom = Color3.fromHex("#3FCB2E") }, -- buy, confirm, "+"
	blue = { Top = Color3.fromHex("#6FD6FF"), Bottom = Color3.fromHex("#1E8BFF") },
	yellow = { Top = Color3.fromHex("#FFE65C"), Bottom = Color3.fromHex("#FFB300") }, -- shop, active tab, featured
	orange = { Top = Color3.fromHex("#FFB35C"), Bottom = Color3.fromHex("#FF6A00") },
	purple = { Top = Color3.fromHex("#C99BFF"), Bottom = Color3.fromHex("#8A3BFF") }, -- gamepasses, epic
	red = { Top = Color3.fromHex("#FF7A7A"), Bottom = Color3.fromHex("#E5202E") }, -- close, gift
	cyan = { Top = Color3.fromHex("#8AF3FF"), Bottom = Color3.fromHex("#1FC2F0") }, -- shop header, currency bar
	grey = { Top = Color3.fromHex("#EEF1F6"), Bottom = Color3.fromHex("#B9C2D0") }, -- inactive tab, owned, common
	light = { Top = Color3.fromHex("#F4FBFF"), Bottom = Color3.fromHex("#DDF0FF") }, -- panel body, icon wells
}
export type SwatchName = "green" | "blue" | "yellow" | "orange" | "purple" | "red" | "cyan" | "grey" | "light"

-- Rarity -> swatch, used on pet and crate cards.
UIStyle.Rarity = { Common = "grey", Rare = "blue", Epic = "purple", Legendary = "yellow" }

-- SIZES (pixels at 1280x720; UIScale handles other screens) ------------------------

UIStyle.Size = {
	Outline = 3, -- UIStroke thickness on every button/card
	PanelOutline = 5, -- big panels and shop frames
	Corner = 7, -- buttons and cards
	PanelCorner = 12,
	InnerBorder = 2, -- light inner line on buttons
	Shadow = 4, -- solid drop shadow straight down
	TextStroke = 2.5, -- outline on white text (3 for titles)
	CheckerTile = 8, -- checker texture tile size
	Touch = 44, -- minimum touch target
}

-- FONTS -----------------------------------------------------------------------------

-- Labels, prices, names: rounded and chunky (Fredoka One is built into Roblox).
UIStyle.LabelFont = Font.new("rbxasset://fonts/families/FredokaOne.json", Enum.FontWeight.Bold)
-- Big slanted titles ("CRYSTAL SHOP", "2X LUCK!"). Check this once in Studio; if the
-- italic doesn't show, try Font.fromEnum(Enum.Font.Bangers) or LuckiestGuy.
UIStyle.TitleFont =
	Font.new("rbxasset://fonts/families/FredokaOne.json", Enum.FontWeight.Bold, Enum.FontStyle.Italic)

-- IMAGES ----------------------------------------------------------------------------
-- Make the PNGs with `npm run icons`, upload them (publish factory, Open Cloud key),
-- then paste the Image asset ids here. Until then icons stay blank.
UIStyle.Icons = {
	checker = "rbxassetid://0",
	coin = "rbxassetid://0",
	gem = "rbxassetid://0",
	crate = "rbxassetid://0",
	potion = "rbxassetid://0",
	bolt = "rbxassetid://0",
	gift = "rbxassetid://0",
	basket = "rbxassetid://0",
	star = "rbxassetid://0",
	sparkle = "rbxassetid://0",
} :: { [string]: string }

-- HELPERS ---------------------------------------------------------------------------

local function corner(parent: Instance, radius: number)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, radius)
	c.Parent = parent
end

local function gradient(parent: Instance, swatch: SwatchName)
	local s = UIStyle.Swatches[swatch]
	local g = Instance.new("UIGradient")
	g.Color = ColorSequence.new(s.Top, s.Bottom)
	g.Rotation = 90
	g.Parent = parent
end

--[[
	Makes a textured block (button, card, bar, tab) in the house style and returns
	(holder, face). Put content inside `face`. Size and position the `holder`.
	Layers: solid shadow, then the coloured face with outline, inner light line and
	checker texture.
]]
function UIStyle.block(swatch: SwatchName, size: UDim2, isPanel: boolean?): (Frame, Frame)
	local S = UIStyle.Size
	local radius = if isPanel then S.PanelCorner else S.Corner
	local holder = Instance.new("Frame")
	holder.Name = "Block"
	holder.Size = size
	holder.BackgroundTransparency = 1

	local shadow = Instance.new("Frame")
	shadow.Name = "Shadow"
	shadow.Size = UDim2.fromScale(1, 1)
	shadow.Position = UDim2.fromOffset(0, S.Shadow)
	shadow.BackgroundColor3 = UIStyle.Outline
	shadow.BorderSizePixel = 0
	shadow.ZIndex = 1
	corner(shadow, radius)
	shadow.Parent = holder

	local face = Instance.new("Frame")
	face.Name = "Face"
	face.Size = UDim2.fromScale(1, 1)
	face.BackgroundColor3 = UIStyle.White
	face.BorderSizePixel = 0
	face.ZIndex = 2
	face.ClipsDescendants = true
	corner(face, radius)
	gradient(face, swatch)
	local stroke = Instance.new("UIStroke")
	stroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	stroke.Color = UIStyle.Outline
	stroke.Thickness = if isPanel then S.PanelOutline else S.Outline
	stroke.Parent = face
	face.Parent = holder

	local checker = Instance.new("ImageLabel")
	checker.Name = "Checker"
	checker.Size = UDim2.fromScale(1, 1)
	checker.BackgroundTransparency = 1
	checker.Image = UIStyle.Icons.checker
	checker.ScaleType = Enum.ScaleType.Tile
	checker.TileSize = UDim2.fromOffset(S.CheckerTile, S.CheckerTile)
	checker.ResampleMode = Enum.ResamplerMode.Pixelated
	checker.ZIndex = 2
	checker.Parent = face

	local inner = Instance.new("Frame")
	inner.Name = "InnerBorder"
	inner.AnchorPoint = Vector2.new(0.5, 0.5)
	inner.Position = UDim2.fromScale(0.5, 0.5)
	inner.Size = UDim2.new(1, -S.InnerBorder * 2, 1, -S.InnerBorder * 2)
	inner.BackgroundTransparency = 1
	inner.ZIndex = 3
	corner(inner, math.max(radius - 2, 0))
	local innerStroke = Instance.new("UIStroke")
	innerStroke.Color = UIStyle.White
	innerStroke.Transparency = 0.45
	innerStroke.Thickness = S.InnerBorder
	innerStroke.Parent = inner
	inner.Parent = face

	return holder, face
end

--[[ White text with the dark outline. Use isTitle for big slanted headings. ]]
function UIStyle.text(text: string, sizePx: number, isTitle: boolean?, color: Color3?): TextLabel
	local label = Instance.new("TextLabel")
	label.Text = text
	label.BackgroundTransparency = 1
	label.FontFace = if isTitle then UIStyle.TitleFont else UIStyle.LabelFont
	label.TextSize = sizePx
	label.TextColor3 = color or UIStyle.White
	label.ZIndex = 5
	local stroke = Instance.new("UIStroke")
	stroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Contextual
	stroke.Color = UIStyle.Outline
	stroke.Thickness = if isTitle then 3 else UIStyle.Size.TextStroke
	stroke.LineJoinMode = Enum.LineJoinMode.Round
	stroke.Parent = label
	return label
end

--[[ A crisp pixel-art icon. `name` is a key of UIStyle.Icons. ]]
function UIStyle.icon(name: string, sizePx: number): ImageLabel
	local img = Instance.new("ImageLabel")
	img.Name = name
	img.BackgroundTransparency = 1
	img.Image = UIStyle.Icons[name] or ""
	img.Size = UDim2.fromOffset(sizePx, sizePx)
	img.ScaleType = Enum.ScaleType.Fit
	img.ResampleMode = Enum.ResamplerMode.Pixelated
	img.ZIndex = 5
	return img
end

-- MOTION ----------------------------------------------------------------------------
-- Everything on screen moves a little. Each returns the Tween so callers can :Cancel().

local function loop(inst: Instance, seconds: number, goal: { [string]: any }, style: Enum.EasingStyle?): Tween
	local info = TweenInfo.new(seconds, style or Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true)
	local t = TweenService:Create(inst, info, goal)
	t:Play()
	return t
end

--[[ Bob up and down (icons, pets, crates, featured items). ]]
function UIStyle.bob(gui: GuiObject, pixels: number?, seconds: number?): Tween
	local p = gui.Position
	return loop(gui, (seconds or 1.8) / 2, { Position = p - UDim2.fromOffset(0, pixels or 8) })
end

--[[ Gentle grow/shrink (buy buttons, "SALE!", "TAP TO CONTINUE"). Adds a UIScale. ]]
function UIStyle.pulse(gui: GuiObject, amount: number?, seconds: number?): Tween
	local scale = gui:FindFirstChildOfClass("UIScale") or Instance.new("UIScale")
	scale.Parent = gui
	return loop(scale, (seconds or 1.2) / 2, { Scale = 1 + (amount or 0.06) })
end

--[[ Rock side to side (badges, gift icons, hanging lanterns). ]]
function UIStyle.wiggle(gui: GuiObject, degrees: number?, seconds: number?): Tween
	gui.Rotation = -(degrees or 6)
	return loop(gui, (seconds or 0.7) / 2, { Rotation = degrees or 6 })
end

--[[ Endless spin (sunburst rays behind rewards and featured items). ]]
function UIStyle.spin(gui: GuiObject, secondsPerTurn: number?): Tween
	gui.Rotation = 0
	local info = TweenInfo.new(secondsPerTurn or 14, Enum.EasingStyle.Linear, Enum.EasingDirection.In, -1)
	local t = TweenService:Create(gui, info, { Rotation = 360 })
	t:Play()
	return t
end

--[[ Shine sweeping across a block's face every few seconds (buy buttons). ]]
function UIStyle.glint(face: Frame, every: number?): Tween
	local shine = Instance.new("Frame")
	shine.Name = "Glint"
	shine.BackgroundColor3 = UIStyle.White
	shine.BackgroundTransparency = 0.4
	shine.BorderSizePixel = 0
	shine.Size = UDim2.new(0.22, 0, 2, 0)
	shine.AnchorPoint = Vector2.new(0.5, 0.5)
	shine.Position = UDim2.fromScale(-0.3, 0.5)
	shine.Rotation = 20
	shine.ZIndex = 4
	shine.Parent = face
	local info = TweenInfo.new(1.1, Enum.EasingStyle.Quad, Enum.EasingDirection.InOut, -1, false, every or 1.7)
	local t = TweenService:Create(shine, info, { Position = UDim2.fromScale(1.3, 0.5) })
	t:Play()
	return t
end

return UIStyle
