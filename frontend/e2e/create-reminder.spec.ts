import { test, expect } from '@playwright/test'

test.describe('Create Reminder Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to login page
    await page.goto('/login')
    
    // Login (passwordless)
    await page.fill('input[type="email"]', 'test@example.com')
    await page.click('button:has-text("Sign In")')
    
    // Wait for redirect to dashboard
    await page.waitForURL('/dashboard')
  })

  test('should create a new reminder', async ({ page }) => {
    // Click create reminder button
    await page.click('button:has-text("Create Reminder")')
    
    // Wait for dialog to open
    await expect(page.locator('text=Create New Reminder')).toBeVisible()
    
    // Fill in the form
    await page.fill('input[id="title"]', 'Test Reminder')
    await page.fill('textarea[id="message"]', 'This is a test reminder message')
    
    // Set phone number (using phone input - react-phone-number-input)
    const phoneInput = page.locator('input[type="tel"]').first()
    await phoneInput.fill('+14155552671')
    
    // Calculate date/time (2 minutes from now)
    const futureDate = new Date()
    futureDate.setMinutes(futureDate.getMinutes() + 2)
    const futureYear = futureDate.getFullYear()
    const futureMonth = futureDate.getMonth() + 1 // 1-indexed
    const futureDay = futureDate.getDate()
    const futureHour = futureDate.getHours()
    const futureMinute = futureDate.getMinutes()
    
    // Select date using DatePicker
    const dialog = page.locator('[role="dialog"]')
    
    // Find DatePicker button by its placeholder text "Select date" or by finding button with Calendar icon
    // The DatePicker button shows "Select date" when empty, or a formatted date when selected
    const datePickerButton = dialog.locator('button').filter({ 
      hasText: /Select date|January|February|March|April|May|June|July|August|September|October|November|December/
    }).first()
    await expect(datePickerButton).toBeVisible({ timeout: 5000 })
    await datePickerButton.click()
    
    // Wait for calendar dropdown to open (look for the calendar popover with weekday headers)
    await page.waitForSelector('text=Sun', { state: 'visible', timeout: 5000 })
    
    // Click on the day - find the calendar grid (7 columns) and click the day button
    // The calendar popover has a grid with 7 columns for days
    const calendarPopover = page.locator('div').filter({ hasText: 'Sun' }).filter({ hasText: 'Mon' }).first()
    const dayButton = calendarPopover.locator(`button:has-text("${futureDay}")`).filter({ 
      hasNotText: /Sun|Mon|Tue|Wed|Thu|Fri|Sat/ 
    }).first()
    
    // Make sure it's enabled and visible
    await expect(dayButton).toBeEnabled({ timeout: 2000 })
    await expect(dayButton).toBeVisible({ timeout: 2000 })
    await dayButton.click()
    
    // Wait for calendar to close
    await page.waitForTimeout(500)
    
    // Select time using TimePicker
    // Find TimePicker button by its placeholder text "Select time" or by finding button with time display
    const timePickerButton = dialog.locator('button').filter({ 
      hasText: /Select time|AM|PM/
    }).filter({
      hasNotText: /Select date|January|February|March|April|May|June|July|August|September|October|November|December/
    }).first()
    await expect(timePickerButton).toBeVisible({ timeout: 2000 })
    await timePickerButton.click()
    
    // Wait for time picker dropdown to open
    await page.waitForSelector('text=Hour', { state: 'visible', timeout: 5000 })
    
    // Select hour (format: "4 PM" or "4 AM")
    const hourDisplay = futureHour === 0 ? '12 AM' : futureHour > 12 ? `${futureHour - 12} PM` : futureHour === 12 ? '12 PM' : `${futureHour} AM`
    
    // Find the time picker popover (has "Hour" and "Minute" labels)
    const timePickerPopover = page.locator('div').filter({ hasText: 'Hour' }).filter({ hasText: 'Minute' }).first()
    
    // Find hour button in the Hour column
    const hourButton = timePickerPopover.locator(`button:has-text("${hourDisplay}")`).first()
    await expect(hourButton).toBeEnabled({ timeout: 2000 })
    await hourButton.click()
    
    // Wait for minute selection to be available and updated after hour selection
    await page.waitForTimeout(500)
    
    // Select minute (format: "00", "01", "02", etc.)
    const minuteDisplay = String(futureMinute).padStart(2, '0')
    
    // Find the Minute column - it's the second div in the grid (after Hour column)
    const timePickerGrid = page.locator('div[class*="grid-cols-2"]').filter({ hasText: 'Minute' }).first()
    const minuteColumnDiv = timePickerGrid.locator('div').nth(1) // Second column (0-indexed)
    const minuteScrollable = minuteColumnDiv.locator('div[class*="space-y"]').first()
    
    // Get all minute buttons
    const allMinuteButtons = minuteScrollable.locator('button')
    const buttonCount = await allMinuteButtons.count()
    
    // Find the button with matching text
    let clicked = false
    for (let i = 0; i < buttonCount; i++) {
      const btn = allMinuteButtons.nth(i)
      const text = await btn.textContent()
      const trimmedText = text?.trim() || ''
      
      if (trimmedText === minuteDisplay) {
        const isEnabled = await btn.isEnabled().catch(() => false)
        if (isEnabled) {
          await btn.click()
          clicked = true
          break
        }
      }
    }
    
    // If exact minute not found or disabled, click first enabled minute
    if (!clicked) {
      const firstEnabled = minuteScrollable.locator('button:not([disabled])').first()
      await expect(firstEnabled).toBeVisible({ timeout: 2000 })
      await firstEnabled.click()
    }
    
    // Wait for time picker to close
    await page.waitForTimeout(500)
    
    // Submit form (button in dialog footer)
    await page.click('button[type="submit"]:has-text("Create Reminder")')
    
    // Wait for success message (toast notification)
    await expect(page.locator('text=Reminder created')).toBeVisible({ timeout: 10000 })
    
    // Wait for dialog to close
    await expect(page.locator('text=Create New Reminder')).not.toBeVisible({ timeout: 5000 })
    
    // Verify reminder appears in dashboard
    await expect(page.locator('text=Test Reminder')).toBeVisible({ timeout: 10000 })
  })
})

