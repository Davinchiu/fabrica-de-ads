async (page) => { for (let k=0;k<120;k++){ if (!page.url().includes('/edit/')) return 'libre tras '+(k*5)+' s'; await page.waitForTimeout(5000);} return 'sigue ocupado'; }
