using Microsoft.AspNetCore.Mvc;

namespace Bridgeway.Web.Pages.Account;

public sealed class SettingsModel : BridgewayPageModel
{
    public SettingsModel() : base("account-settings") { }

    public void OnGet() { }
}
