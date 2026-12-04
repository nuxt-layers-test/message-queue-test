import {test,expect} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('operational navigation and accessibility',async({page})=>{
 await page.goto('/')
 await expect(page.getByRole('heading',{name:'Message Queue',exact:true})).toBeVisible()
 await expect(page.getByRole('status').filter({hasText:/Page loaded|No records in this scope/})).toBeVisible()
 for(const name of ['Subscriptions','Deliveries and recovery','Attempt history','Custody history','Control evidence','Administration']){
  await page.getByRole('button',{name,exact:true}).click()
  await expect(page.getByRole('status').filter({hasText:/Page loaded|No records in this scope/})).toBeVisible()
 }
 const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze()
 expect(results.violations).toEqual([])
})
test('protected control review and cancellation',async({page})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Administration',exact:true}).click()
 const control=page.getByRole('button',{name:/Review pause|Review resume/})
 await expect(control).toBeVisible()
 await control.focus();await page.keyboard.press('Enter')
 await expect(page.getByRole('heading',{name:/Confirm dispatch/})).toBeVisible()
 await expect(page.getByRole('button',{name:'Request control'})).toBeDisabled()
 await page.getByRole('button',{name:'Cancel',exact:true}).click()
 await expect(page.getByRole('heading',{name:/Confirm dispatch/})).toHaveCount(0)
})
test('responsive operations remain navigable',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/')
 await page.getByRole('button',{name:'Subscriptions',exact:true}).click()
 await expect(page.getByRole('status').filter({hasText:/Page loaded|No records in this scope/})).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('anonymous session cannot open privileged registration',async({page,context})=>{
 await context.setExtraHTTPHeaders({})
 await page.goto('/')
 await expect(page.getByRole('status').filter({hasText:'Access denied'})).toBeVisible()
 await expect(page.getByRole('button',{name:'Register subscription'})).toHaveCount(0)
 await expect(page.getByRole('button',{name:'Administration',exact:true})).toHaveCount(0)
})
test('reader sees history but not protected controls',async({page,context})=>{
 const token=process.env.MQ_TEST_READER_TOKEN
 if(!token||!/^[a-f0-9]{64}$/.test(token))throw Error('Reader fixture token required')
 await context.setExtraHTTPHeaders({authorization:'Bearer '+token})
 await page.goto('/')
 await expect(page.getByRole('button',{name:'Subscriptions',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Subscriptions',exact:true}).click()
 await expect(page.getByRole('status').filter({hasText:/Page loaded|No records in this scope/})).toBeVisible()
 await expect(page.getByRole('button',{name:'Register subscription'})).toHaveCount(0)
 await page.getByRole('button',{name:'Administration',exact:true}).click()
 await expect(page.getByRole('status').filter({hasText:/Page loaded|No records in this scope/})).toBeVisible()
 await expect(page.getByRole('button',{name:/Review pause|Review resume/})).toHaveCount(0)
})
